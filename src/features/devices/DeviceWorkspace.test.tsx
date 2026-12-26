import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import DeviceWorkspace from './DeviceWorkspace';
import {deviceApi,DeviceError} from './deviceApi';
vi.mock('./deviceApi',()=>({deviceApi:vi.fn(),deviceToken:()=> 'test-token',DeviceError:class extends Error{constructor(public status:number,message:string){super(message);}}}));
const api=vi.mocked(deviceApi);
const device={id:'device-1',property_id:'property-1',property_address:'123 Main',label:'BS-001',device_type:'bait_station',lifecycle:'planned',version:1,location_version:1,historical_installation:false,locations:[{version:1,zone:'Garden',description:'Fence',reason:'Monitoring',effective_at:'2026-10-13'}],events:[]};
let items:typeof device[]=[],failNetwork=false;
beforeEach(()=>{items=[];failNetwork=false;api.mockReset();api.mockImplementation(async(path,body)=>{
 if(path==='/settings')return {enabled:true,role:'MANAGER'} as never;
 if(path==='/options')return {properties:[{id:'property-1',address:'123 Main',customer_name:'Client'}],equipment:[],jobs:[]} as never;
 if(path.startsWith('/?'))return {items,has_more:false} as never;
 if(body){if(failNetwork)throw new DeviceError(0,'Connection interrupted');return device as never;}
 return device as never;
});});afterEach(cleanup);
async function registration(){
 await screen.findByText(/No devices match/);
 await waitFor(()=>expect(screen.getByRole('option',{name:'Client — 123 Main'})).toBeTruthy());
 fireEvent.change(screen.getByLabelText('Property'),{target:{value:'property-1'}});
 await waitFor(()=>expect((screen.getByLabelText('Permanent label') as HTMLInputElement).disabled).toBe(false));
 fireEvent.change(screen.getByLabelText('Permanent label'),{target:{value:'BS-001'}});
 fireEvent.change(screen.getByLabelText('Location zone'),{target:{value:'Garden'}});
 fireEvent.change(screen.getByLabelText('Location description'),{target:{value:'Fence'}});
 fireEvent.change(screen.getByLabelText('Registration reason'),{target:{value:'Monitoring'}});
}
it('registers a planned device with explicit property and retry key',async()=>{
 render(<DeviceWorkspace mode="staff"/>);await registration();fireEvent.click(screen.getByRole('button',{name:'Register device'}));
 await waitFor(()=>expect(api).toHaveBeenCalledWith('/',expect.objectContaining({property_id:'property-1',label:'BS-001',reason:'Monitoring',request_key:expect.any(String)})));
});
it('shows technician history without management controls',async()=>{
 items=[device];render(<DeviceWorkspace mode="technician" jobId="job-1"/>);fireEvent.click(await screen.findByRole('button',{name:/BS-001/}));
 await screen.findByText(/Version 1: Garden/);
 expect(screen.queryByRole('button',{name:'Register device'})).toBeNull();expect(screen.queryByRole('button',{name:'Retire device'})).toBeNull();
 expect(api).toHaveBeenCalledWith('/device-1?job_id=job-1');
});
it('requires an active job or explicit historical installation before confirming',async()=>{
 items=[device];render(<DeviceWorkspace mode="staff"/>);fireEvent.click(await screen.findByRole('button',{name:/BS-001/}));
 fireEvent.change(await screen.findByLabelText('Decision reason'),{target:{value:'Existing installation verified'}});
 expect((screen.getByRole('button',{name:'Confirm installation'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(screen.getByLabelText(/Record an existing historical installation/));fireEvent.click(screen.getByRole('button',{name:'Confirm installation'}));
 await waitFor(()=>expect(api).toHaveBeenCalledWith('/device-1/install',expect.objectContaining({historical_installation:true,job_id:null,version:1})));
});
it('retries unconfirmed registration using the identical payload',async()=>{
 failNetwork=true;render(<DeviceWorkspace mode="staff"/>);await registration();fireEvent.click(screen.getByRole('button',{name:'Register device'}));
 await screen.findByRole('button',{name:'Retry unconfirmed action'});const first=api.mock.calls.find(([path])=>path==='/')?.[1];
 failNetwork=false;fireEvent.click(screen.getByRole('button',{name:'Retry unconfirmed action'}));
 await waitFor(()=>expect(api.mock.calls.filter(([path])=>path==='/')).toHaveLength(2));expect(api.mock.calls.filter(([path])=>path==='/')[1][1]).toEqual(first);
});
it('records a field service visit for an installed device',async()=>{
 const installed={...device,lifecycle:'installed'};items=[installed];api.mockImplementation(async(path,body)=>{
  if(path==='/settings')return {enabled:true,role:'TECHNICIAN'} as never;
  if(path.startsWith('/?'))return {items,has_more:false} as never;
  return installed as never;
 });
 render(<DeviceWorkspace mode="technician" jobId="job-1"/>);
 fireEvent.click(await screen.findByRole('button',{name:/BS-001/}));
 fireEvent.change(await screen.findByLabelText('Activity level'),{target:{value:'moderate'}});
 fireEvent.change(screen.getByLabelText('Bait consumed (%)'),{target:{value:'40'}});
 fireEvent.change(screen.getByLabelText('Action taken'),{target:{value:'Replaced bait block and cleaned tray'}});
 fireEvent.click(screen.getByRole('button',{name:'Record service visit'}));
 await screen.findByText('Field service visit recorded.');
 expect(api).toHaveBeenCalledWith('/device-1/record_service',{activity_level:'moderate',bait_consumed_pct:40,action_taken:'Replaced bait block and cleaned tray',job_id:'job-1'});
});
it('tells a technician when the assigned job has no registered devices',async()=>{
 render(<DeviceWorkspace mode="technician" jobId="job-1"/>);
 expect(await screen.findByText('No registered devices are available for this assigned job.')).toBeTruthy();
});
