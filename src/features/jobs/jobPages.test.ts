import {beforeEach,it,expect,vi} from 'vitest';
import axios from '../../auth/apiClient';
import {fetchJobPage,fetchCalendarPages} from './jobPages';
vi.mock('../../auth/apiClient',()=>({default:{get:vi.fn()}}));
const get=vi.mocked(axios.get);
beforeEach(()=>get.mockReset());
it('sends page parameters and returns cursor metadata without auto-fetching the company history',async()=>{
 get.mockResolvedValue({data:[{id:'one',scheduled_start:'2026-11-01',technician_id:'tech'}],headers:{'x-has-more':'true','x-next-cursor':'next'}});
 const page=await fetchJobPage({cursor:'prior',status:'scheduled'});
 expect(get).toHaveBeenCalledTimes(1);
 expect(get.mock.calls[0][1]?.params).toEqual({limit:50,cursor:'prior',status:'scheduled'});
 expect(page).toMatchObject({hasMore:true,nextCursor:'next',items:[{id:'one',technicianId:'tech'}]});
});
it('collects all calendar pages only within the requested visible window',async()=>{
 get.mockResolvedValueOnce({data:[{id:'one'}],headers:{'x-has-more':'true','x-next-cursor':'next'}}).mockResolvedValueOnce({data:[{id:'two'}],headers:{'x-has-more':'false'}});
 expect(await fetchCalendarPages({startStr:'2026-11-01',endStr:'2026-12-01'})).toEqual([{id:'one'},{id:'two'}]);
 expect(get.mock.calls[1][1]?.params).toMatchObject({from:'2026-11-01',through:'2026-12-01',limit:200,cursor:'next'});
});
it('fails visibly if a calendar cursor repeats instead of looping forever',async()=>{
 get.mockResolvedValue({data:[],headers:{'x-has-more':'true','x-next-cursor':'same'}});
 await expect(fetchCalendarPages({startStr:'2026-11-01',endStr:'2026-12-01'})).rejects.toThrow(/next page/);
 expect(get).toHaveBeenCalledTimes(2);
});
it('bounds dense calendar windows and asks users to narrow the view',async()=>{
 let n=0;get.mockImplementation(async()=>({data:[],headers:{'x-has-more':'true','x-next-cursor':String(++n)}}));
 await expect(fetchCalendarPages({startStr:'2026-11-01',endStr:'2026-12-01'})).rejects.toThrow(/week or day/);
 expect(get).toHaveBeenCalledTimes(10);
});
