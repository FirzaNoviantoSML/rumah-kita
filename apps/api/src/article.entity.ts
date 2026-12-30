import { Column, Entity, PrimaryColumn } from 'typeorm'

@Entity({schema:'rk', name:'demo_guides', synchronize:false})
export class DemoGuideRow {
  @PrimaryColumn('uuid') id!: string
  @Column('text') topic!: string
  @Column('text') title!: string
  @Column('text') body!: string
}
