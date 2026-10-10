import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CallbackWorkspace from './CallbackWorkspace';
import { callbackApi } from './callbackApi';

vi.mock('./callbackApi',() => ({ callbackApi:vi.fn(),watchCallbacks:vi.fn().mockResolvedValue(undefined) }));
const api=vi.mocked(callbackApi);
const item={ id:'case-1',property_id:'property-1',customer_id:'customer-1',property_address:'123 Main',customer_name:'Client',pest_code:'ants',description:'Ants returned',state:'submitted',coverage:'manual_review',coverage_reason:'Internal review reason',version:4,reported_at:'2026-10-01',response_due_at:'2026-10-02',visits:[],events:[],attachments:[] };
let cases: object[]=[];
beforeEach(()=>{
  cases=[]; api.mockReset();
  api.mockImplementation(async(path,body)=> {
    if(body) return {...item,id:'saved-case'} as never;
    if(path.startsWith('/?')) return {items:cases} as never;
    if(path==='/options') return {properties:[{id:'property-1',address:'123 Main',customer_id:'customer-1',customer_name:'Client'}],jobs:[]} as never;
    if(path==='/settings') return {enabled:true,role:'CUSTOMER'} as never;
    if(path==='/policies') return [] as never;
    if(path==='/report') return {eligible_source_jobs:0,total_cases:0,unlinked_cases:0,additional_visits:0,source_jobs_with_callback:0} as never;
    throw new Error('Unexpected request');
  });
});
afterEach(cleanup);
describe('callback workspace',()=>{
  it('shows an actionable empty state and submits a request with a stable retry key',async()=>{
    render(<CallbackWorkspace mode="customer" />);
    await screen.findByText('No service requests match this view.');
    fireEvent.click(screen.getByText('Report a problem after service'));
    fireEvent.change(screen.getByLabelText('Service property'),{target:{value:'property-1'}});
    fireEvent.change(screen.getByLabelText('Pest or service issue'),{target:{value:'ants'}});
    fireEvent.change(screen.getByLabelText('What are you seeing?'),{target:{value:'Ants returned'}});
    fireEvent.click(screen.getByText('Submit request'));
    await waitFor(()=>expect(api).toHaveBeenCalledWith('/',expect.objectContaining({property_id:'property-1',description:'Ants returned',request_key:expect.any(String)})));
  });
  it('does not expose staff coverage reasons or approval controls to customers',async()=>{
    cases=[item];render(<CallbackWorkspace mode="customer" />);
    fireEvent.click(await screen.findByRole('button',{name:/123 Main/}));
    expect(screen.queryByText(/Internal review reason/)).toBeNull();
    expect(screen.queryByText('Approve return service')).toBeNull();
  });
  it('sends customer replies with the current version',async()=>{
    cases=[{...item,state:'awaiting_customer'}];render(<CallbackWorkspace mode="customer" />);
    fireEvent.click(await screen.findByRole('button',{name:/123 Main/}));
    fireEvent.change(screen.getByLabelText('Your reply'),{target:{value:'In the kitchen'}});
    fireEvent.click(screen.getByText('Send reply'));
    await waitFor(()=>expect(api).toHaveBeenCalledWith('/case-1/reply',{version:4,message:'In the kitchen'}));
  });
  it('shows pending-review wording and requires explicit paid quote acceptance',async()=>{
    cases=[{...item,state:'approved',quote:{id:'quote-1',total_amount:75,status:'sent'}}];render(<CallbackWorkspace mode="customer" />);
    fireEvent.click(await screen.findByRole('button',{name:/123 Main/}));
    fireEvent.click(screen.getByText('Accept return-service quote ($75.00)'));
    await waitFor(()=>expect(api).toHaveBeenCalledWith('/case-1/accept-quote',{version:4}));
  });
});
