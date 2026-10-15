import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import RecurringWorkspace from './RecurringWorkspace';
import {recurringApi} from './recurringApi';
vi.mock('./recurringApi',()=>({recurringApi:vi.fn(),recurringToken:()=> 'test-token'}));
const api=vi.mocked(recurringApi);
let role='MANAGER',enabled=true,items:unknown[]=[];
beforeEach(()=>{role='MANAGER';enabled=true;items=[];api.mockReset();api.mockImplementation(async(path,body)=>{
 if(path==='/settings')return {enabled,timezone:'America/Denver',horizon:30,lookback:90,role} as never;
 if(path.startsWith('/?'))return {items,has_more:false} as never;
 if(path==='/assess')return {processed_contracts:1,has_more:false} as never;
 return {...items[0] as object,events:[{id:'event',state:'open',created_at:'2026-10-10T12:00:00Z'}]} as never;
});});afterEach(cleanup);
it('shows an actionable empty state and a read-only explanation',async()=>{render(<RecurringWorkspace/>);await screen.findByText(/No exceptions match/);expect(screen.getByText(/does not create jobs/)).toBeTruthy();});
it('keeps configuration and assessment controls out of dispatcher view',async()=>{role='DISPATCHER';render(<RecurringWorkspace/>);await screen.findByText(/No exceptions match/);expect(screen.queryByRole('button',{name:'Run shadow assessment'})).toBeNull();expect(screen.queryByLabelText('Recurring timezone')).toBeNull();});
it('shows disabled configuration without requesting the queue',async()=>{enabled=false;render(<RecurringWorkspace/>);await screen.findByText(/Shadow review is disabled/);expect(api.mock.calls.some(([p])=>p.startsWith('/?'))).toBe(false);});
it('retains the request key when retrying an interrupted assessment',async()=>{let attempts=0;const original=api.getMockImplementation()!;api.mockImplementation(async(p,b)=>{if(p==='/assess'&&attempts++===0)throw new Error('Connection interrupted');return original(p,b);});render(<RecurringWorkspace/>);await screen.findByText(/No exceptions match/);fireEvent.click(screen.getByRole('button',{name:'Run shadow assessment'}));await screen.findByText('Connection interrupted');fireEvent.click(screen.getByRole('button',{name:'Retry assessment'}));await screen.findByText(/Shadow assessment recorded/);const calls=api.mock.calls.filter(([p])=>p==='/assess');expect(calls[0][1]).toEqual(calls[1][1]);});
it('opens evidence and history without offering fulfillment actions',async()=>{items=[{id:'exception',contract_id:'contract',reason:'missing_job',state:'open',last_detected_at:'2026-10-10T12:00:00Z',evidence:{preview:true},occurrence:{nominal_date:'2026-10-10',timezone:'America/Denver',match_state:'missing'}}];render(<RecurringWorkspace/>);fireEvent.click(await screen.findByRole('button',{name:'Review Missing visit'}));await screen.findByRole('heading',{name:'Assessment history'});expect(screen.queryByRole('button',{name:/skip|reschedule/i})).toBeNull();});
it('filters by reason and state',async()=>{render(<RecurringWorkspace/>);await screen.findByText(/No exceptions match/);fireEvent.change(screen.getByLabelText('Reason'),{target:{value:'cancelled_visit'}});await waitFor(()=>expect(api.mock.calls.some(([p])=>p.includes('reason=cancelled_visit'))).toBe(true));fireEvent.change(screen.getByLabelText('State'),{target:{value:'resolved'}});await waitFor(()=>expect(api.mock.calls.some(([p])=>p.includes('state=resolved'))).toBe(true));});
