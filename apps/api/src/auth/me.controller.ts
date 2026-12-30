import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException,
  Put, Query, Req, UnauthorizedException } from '@nestjs/common'
import { DataSource } from 'typeorm'
import type { components } from '@rk/contracts'
import type { AuthenticatedRequest } from '../access.guard'
import { ChooseSpaceDto, OnboardDto, SpacesDto } from './dto'
import { Sessions } from './sessions'

type Schema = components['schemas']
type Space = Schema['Space']
type SpaceRow = Space & {membership:string}

@Controller('me')
export class MeController {
  constructor(private readonly db:DataSource, private readonly sessions:Sessions) {}

  @Get()
  async profile(@Req() req:AuthenticatedRequest):Promise<Schema['MyProfile']> {
    const [row]:{profile:Schema['MyProfile']|null}[] = await this.db.query(
      'SELECT rk.auth_me($1) AS profile',[req.session.sessionId])
    if (!row.profile || row.profile.id !== req.session.profileId) throw new UnauthorizedException()
    return row.profile
  }

  @Put()
  async onboard(@Req() req:AuthenticatedRequest,@Body() dto:OnboardDto) {
    const {displayName,bornOn,layout,zone,hideName} = dto
    const [row]:{ok:boolean}[] = await this.db.query(
      'SELECT EXISTS(SELECT FROM pg_timezone_names WHERE name=$1 AND $2::date <= (now() AT TIME ZONE name)::date) AS ok',
      [zone,bornOn])
    if (!row.ok) throw new BadRequestException()
    const [saved]:{ok:boolean}[] = await this.db.query('SELECT rk.auth_onboard($1,$2,$3,$4,$5,$6) AS ok',
      [req.session.sessionId,displayName,bornOn,layout,zone,hideName])
    if (!saved.ok) throw new ConflictException()
    return this.profile(req)
  }

  @Get('spaces')
  async spaces(@Req() req:AuthenticatedRequest,@Query() query:SpacesDto):Promise<Schema['SpacePage']> {
    const {sessionId} = req.session
    const {cursor,sort,limit} = query
    const order = sort === 'createdAt:asc' ? 'ASC' : 'DESC'
    const sign = (row:SpaceRow) => this.sessions.mac('spaces',sessionId,sort,row.id,row.membership)
    const anchor = cursor?.split('.')[0] ?? null
    if (cursor && !/^[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(cursor)) throw new BadRequestException()
    // Include the anchor itself to check membership and signature against this snapshot.
    const rows:SpaceRow[] = await this.db.query(`
      WITH available AS (
        SELECT *,row_number() OVER (ORDER BY created ${order},id ${order}) AS position
        FROM rk.auth_spaces($1)
      )
      SELECT id,kind,label,zone,membership FROM available
      WHERE $2::text IS NULL OR position >= (SELECT position FROM available WHERE id::text=$2)
      ORDER BY position LIMIT $3`, [sessionId,anchor,limit+2])
    if (cursor) {
      const first = rows.shift()
      if (!first || cursor !== first.id + '.' + sign(first)) throw new NotFoundException()
    }
    const last = rows[limit-1]
    return {
      items:rows.slice(0,limit).map(({id,kind,label,zone}) => ({id,kind,label,zone})),
      ...(rows.length > limit ? {nextCursor:last.id + '.' + sign(last)} : {})
    }
  }

  @Put('active-space')
  async choose(@Req() req:AuthenticatedRequest,@Body() dto:ChooseSpaceDto):Promise<Space> {
    const [space]:Space[] = await this.db.query('SELECT * FROM rk.auth_choose($1,$2)',
      [req.session.sessionId,dto.spaceId])
    if (!space) throw new NotFoundException()
    return space
  }
}
