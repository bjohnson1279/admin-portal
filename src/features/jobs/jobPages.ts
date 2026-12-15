import axios from '../../auth/apiClient';
export interface JobPage { items: any[]; hasMore: boolean; nextCursor?: string; }
export async function fetchJobPage(params: Record<string, unknown> = {}, signal?: AbortSignal): Promise<JobPage> {
  const response=await axios.get('/api/v1/jobs',{params:{limit:50,...params},signal});
  const items=response.data.map((job:any)=>({...job,scheduledStart:job.scheduledStart??job.scheduled_start,scheduledEnd:job.scheduledEnd??job.scheduled_end,technicianId:job.technicianId??job.technician_id}));
  const hasMore=String(response.headers['x-has-more'])==='true';
  const nextCursor=response.headers['x-next-cursor'] || undefined;
  if(hasMore&&!nextCursor)throw new Error('The next job page could not be loaded. Please refresh.');
  return {items,hasMore,nextCursor};
}

export async function fetchCalendarPages(range:{startStr:string;endStr:string},params:Record<string,unknown>={},signal?:AbortSignal) {
  const events:any[]=[];let cursor:string|undefined;
  for(let page=0;page<10;page++) {
    const response=await axios.get('/api/v1/jobs/calendar',{params:{...params,from:range.startStr,through:range.endStr,limit:200,cursor},signal});
    events.push(...response.data);
    if(String(response.headers['x-has-more'])!=='true')return events;
    const next=response.headers['x-next-cursor'];
    if(!next||next===cursor)throw new Error('The calendar could not load its next page. Please refresh.');
    cursor=next;
  }
  throw new Error('Too many appointments to display. Choose a week or day view.');
}

// Feature #24: visits active recurring contracts will produce that nobody has booked yet.
export async function fetchProjectedVisits(range:{startStr:string;endStr:string},params:Record<string,unknown>={},signal?:AbortSignal) {
  const response=await axios.get('/api/v1/visit-calendar/projected',{params:{...params,from:range.startStr,through:range.endStr},signal});
  return Array.isArray(response.data)?response.data:[];
}
