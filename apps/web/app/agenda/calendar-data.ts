import type { Schema } from '../session'

export type Entry=(Schema['Event']|Schema['SpecialDate'])&{
  startsLocal?:string;endsLocal?:string;specialType?:'birthday'|'anniversary'|'other'
}
export type Context=Schema['AgendaContext']
export type Kind='event'|'special'
export type Form={
  kind:Kind; id?:string; revision?:number; title:string; day:string; lastDay:string;
  allDay:boolean; startTime:string; endTime:string; zone:string;
  audience:''|'private'|'selected'|'family'; participantIds:string[];
  recurrence:'none'|'daily'|'weekly'|'monthly'|'yearly'; until:string; exceptions:string[];
  reminder:string; specialType:'birthday'|'anniversary'|'other'
}

export const category=(kind:Kind)=>kind==='special'?'Hari spesial':'Agenda'
export const route=(kind:Kind)=>kind==='special'?'special-dates':'events'
const weekdayParts = new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric',timeZone:'UTC'})
const fullDay = new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
const dateTime=(zone:string)=>new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:zone})
export const stamp=(day:string)=>Date.parse(day+'T00:00:00Z')
export const dateLabel=(day:string)=>fullDay.format(stamp(day))
export const monthLabel=(month:string)=>weekdayParts.format(stamp(month+'-01'))
export const dayKey=(stamp:number)=>new Date(stamp).toISOString().slice(0,10)
export const addDays=(day:string,offset:number)=>dayKey(stamp(day)+offset*86400000)
export function dateInZone(input:Date,zone:string){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(input)
  return ['year','month','day'].map(name=>parts.find(p=>p.type===name)?.value).join('-')
}
export function monthKey(month:string,offset:number){
  const cursor=new Date(stamp(month+'-01'))
  cursor.setUTCMonth(cursor.getUTCMonth()+offset)
  return cursor.toISOString().slice(0,7)
}
export function displayDay(item:Entry,zone:string){
  return item.startsOn?(item.occurrenceDay??item.startsOn):dateInZone(new Date(item.occurrenceStartsAt??item.startsAt),zone)
}
export function lastDisplayDay(item:Entry,zone:string){
  if(item.startsOn&&item.endsOn)return addDays(displayDay(item,zone),(stamp(item.endsOn)-stamp(item.startsOn))/86400000-1)
  const end=item.occurrenceEndsAt??item.endsAt
  return end?dateInZone(new Date(Date.parse(end)-1),zone):displayDay(item,zone)
}
export function scheduleLabel(item:Entry,zone:string){
  if(item.startsOn)return 'Sepanjang hari'
  const first=item.occurrenceStartsAt??item.startsAt
  const last=item.occurrenceEndsAt??item.endsAt
  const format=dateTime(zone)
  return format.format(new Date(first))+(last?'–'+format.format(new Date(last)):'')+' · '+zone
}
export function blank(kind:Kind,day:string,zone:string,personal:boolean):Form {
  return {kind,title:'',day,lastDay:day,allDay:kind==='special',startTime:'09:00',endTime:'10:00',zone,
    audience:personal?'private':'',participantIds:[],recurrence:kind==='special'?'yearly':'none',
    until:'',exceptions:[],reminder:'',specialType:kind==='special'?'birthday':'other'}
}
export function edit(entry:Entry):Form {
  const kind=entry.kind
  return {...blank(kind,entry.startsOn??entry.startsLocal?.slice(0,10)??entry.startsAt.slice(0,10),entry.zone,entry.audience==='private'),
    id:entry.id,revision:entry.revision,title:entry.title,allDay:!!entry.startsOn,
    lastDay:entry.endsOn?addDays(entry.endsOn,-1):entry.endsLocal?.slice(0,10)??'',
    startTime:entry.startsLocal?.slice(11)??'',endTime:entry.endsLocal?.slice(11)??'',
    audience:entry.audience,participantIds:entry.audience==='selected'?entry.participantIds:[],recurrence:entry.recurrence,
    until:entry.repeatUntil??'',exceptions:entry.exceptionDates,reminder:entry.remindMinutes?.toString()??'',
    specialType:('specialType' in entry?entry.specialType:undefined)??'other'}
}
export function payload(form:Form){
  return {
    title:form.title,zone:form.zone,audience:form.audience,
    participantIds:form.audience==='selected'?form.participantIds:[],
    recurrence:form.recurrence,
    ...(form.allDay?{startsOn:form.day,endsOn:addDays(form.kind==='special'?form.day:form.lastDay,1)}:
      {startsLocal:form.day+'T'+form.startTime,...(form.lastDay&&form.endTime?{endsLocal:form.lastDay+'T'+form.endTime}:{})}),
    ...(form.recurrence!=='none'?{repeatUntil:form.until||undefined,exceptionDates:form.exceptions}:{}),
    ...(form.reminder?{remindMinutes:Number(form.reminder)}:{}),
    ...(form.kind==='special'?{specialType:form.specialType}:{}),
    ...(form.id?{revision:form.revision}:{})
  }
}

export function restored(text:string):Form|undefined {
  try {
    const data=JSON.parse(text) as Form
    if (data&&['event','special'].includes(data.kind)&&typeof data.title==='string'&&
      typeof data.day==='string'&&typeof data.zone==='string'&&Array.isArray(data.participantIds)&&
      Array.isArray(data.exceptions))return data
  } catch {}
  return undefined
}
