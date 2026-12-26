import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import InspectionWorkspace from './InspectionWorkspace';
import {inspectionApi,InspectionError} from './inspectionApi';
vi.mock('./inspectionApi',()=>({inspectionApi:vi.fn(),inspectionToken:()=> 'test-token',InspectionError:class extends Error{constructor(public status:number,message:string){super(message);}}}));
const api=vi.mocked(inspectionApi);
const draft={id:'inspection-1',job_id:'job-1',state:'in_progress',version:3,revision:1,property_address:'123 Main',customer_name:'Client',job_status:'in_progress',revisions:[{revision:1,findings:{summary:'Ant activity',zones:[{name:'Kitchen',pests:['ants'],evidence:'observed',severity:'low',inaccessible:false,notes:'Window gap'}]}}],attachments:[],events:[]};
let item=draft,networkFailure=false;
beforeEach(()=>{item={...draft};networkFailure=false;api.mockReset();api.mockImplementation(async(path,body)=>{
 if(path==='/settings')return {enabled:true,role:'MANAGER'} as never;
 if(path==='/options')return [] as never;
 if(path.startsWith('/?'))return {items:[item],has_more:false} as never;
 if(body){if(networkFailure)throw new InspectionError(0,'Connection interrupted');if(path.endsWith('/propose_treatment'))return {...item,proposal:{recommended_service:(body as any).recommended_service,estimated_amount:String((body as any).estimated_amount),notes:(body as any).notes}} as never;return {...item,version:item.version+1,state:path.endsWith('/submit')?'submitted':item.state} as never;}
 return item as never;
});});
afterEach(cleanup);
it('requires saving local changes before submitting',async()=>{
 render(<InspectionWorkspace mode="technician" jobId="job-1"/>);
 fireEvent.click(await screen.findByRole('button',{name:/123 Main/}));
 fireEvent.change(await screen.findByLabelText('Findings summary'),{target:{value:'New findings'}});
 expect((screen.getByRole('button',{name:'Submit for review'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Save draft'}));
 await waitFor(()=>expect(api).toHaveBeenCalledWith('/inspection-1/save',expect.objectContaining({version:3,request_key:expect.any(String),findings:expect.objectContaining({summary:'New findings'})})));
});
it('does not show staff review controls to technicians',async()=>{
 item={...draft,state:'submitted'};render(<InspectionWorkspace mode="technician" jobId="job-1"/>);
 fireEvent.click(await screen.findByRole('button',{name:/123 Main/}));
 await screen.findByText(/Inspection: submitted/);
 expect(screen.queryByRole('button',{name:'Approve findings'})).toBeNull();
 expect(screen.queryByRole('button',{name:'Cancel inspection'})).toBeNull();
});
it('requires a review reason and sends the current revision version',async()=>{
 item={...draft,state:'submitted'};render(<InspectionWorkspace mode="staff"/>);
 fireEvent.click(await screen.findByRole('button',{name:/123 Main/}));
 const button=await screen.findByRole('button',{name:'Request revision'});
 expect((button as HTMLButtonElement).disabled).toBe(true);
 fireEvent.change(screen.getByLabelText('Review reason'),{target:{value:'Inspect pantry'}});
 fireEvent.click(button);
 await waitFor(()=>expect(api).toHaveBeenCalledWith('/inspection-1/review',expect.objectContaining({version:3,decision:'revision_requested',reason:'Inspect pantry',request_key:expect.any(String)})));
});
it('retries an unconfirmed save with the same key and payload',async()=>{
 networkFailure=true;render(<InspectionWorkspace mode="technician" jobId="job-1"/>);
 fireEvent.click(await screen.findByRole('button',{name:/123 Main/}));
 fireEvent.click(await screen.findByRole('button',{name:'Save draft'}));
 await screen.findByRole('button',{name:'Retry unconfirmed action'});
 const first=api.mock.calls.find(([path])=>path==='/inspection-1/save')?.[1];
 networkFailure=false;fireEvent.click(screen.getByRole('button',{name:'Retry unconfirmed action'}));
 await waitFor(()=>expect(api.mock.calls.filter(([path])=>path==='/inspection-1/save')).toHaveLength(2));
 expect(api.mock.calls.filter(([path])=>path==='/inspection-1/save')[1][1]).toEqual(first);
});
it('generates a treatment proposal for a reviewed inspection',async()=>{
 item={...draft,state:'reviewed'};render(<InspectionWorkspace mode="staff"/>);
 fireEvent.click(await screen.findByRole('button',{name:/123 Main/}));
 fireEvent.change(await screen.findByLabelText('Recommended service'),{target:{value:'Perimeter Ant Barrier'}});
 fireEvent.change(screen.getByLabelText('Estimated amount'),{target:{value:'245'}});
 fireEvent.change(screen.getByLabelText('Proposal notes'),{target:{value:'Seal window gap and apply perimeter gel'}});
 fireEvent.click(screen.getByRole('button',{name:'Generate treatment proposal'}));
 await screen.findByText(/Proposed: Perimeter Ant Barrier \(\$245\)/);
 expect(api).toHaveBeenCalledWith('/inspection-1/propose_treatment',{recommended_service:'Perimeter Ant Barrier',estimated_amount:245,notes:'Seal window gap and apply perimeter gel'});
});
it.each([
 ['technician','No inspection is assigned to this job.'],
 ['staff','No inspections match this view. Select a scheduled job to create one.'],
] as const)('explains an empty inspection list to %s users',async(mode,text)=>{
 api.mockImplementation(async path=>(path==='/settings'?{enabled:true,role:'MANAGER'}:path==='/options'?[]:{items:[],has_more:false}) as never);
 render(<InspectionWorkspace mode={mode} jobId={mode==='technician'?'job-1':undefined}/>);
 expect(await screen.findByText(text)).toBeTruthy();
});
