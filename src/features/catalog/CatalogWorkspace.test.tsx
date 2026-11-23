import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import CatalogWorkspace from './CatalogWorkspace';
import {catalogApi,CatalogError} from './catalogApi';
vi.mock('./catalogApi',()=>({catalogApi:vi.fn(),catalogToken:()=> 'test-token',CatalogError:class extends Error{constructor(public status:number,message:string){super(message);}}}));
const api=vi.mocked(catalogApi);
const data={trade_name:'Test product',manufacturer:'Test manufacturer',category:'pesticide',jurisdiction:'TEST',identifier_status:'known',identifier_type:'OTHER',identifier_value:'TEST-REG',identifier_reason:'',label_required:true,sds_required:true,document_exception:'',inventory_item_id:null};
const product={id:'product-1',code:'TEST',versions:[{revision:1,status:'in_review',version:4,data,documents:[]}],events:[]};
let role='MANAGER',items:typeof product[]=[];
beforeEach(()=>{role='MANAGER';items=[];api.mockReset();api.mockImplementation(async(path,body)=>{
 if(path==='/settings')return {enabled:true,role} as never;
 if(path==='/options')return [] as never;
 if(path==='/compliance-summary')return {total_products:12,active_verified_count:9,in_review_count:2,draft_count:1,expired_review_count:0} as never;
 if(path.startsWith('/?'))return {items,has_more:false} as never;
 if(body)return product as never;
 return product as never;
});});afterEach(cleanup);
it('creates an explicit unknown-identifier draft without inventing a value',async()=>{
 render(<CatalogWorkspace mode="staff"/>);await screen.findByText(/No products match/);
 fireEvent.change(screen.getByLabelText('Permanent product code'),{target:{value:'TEST'}});
 fireEvent.change(screen.getByLabelText('Trade name'),{target:{value:'Test product'}});
 fireEvent.change(screen.getByLabelText('Manufacturer'),{target:{value:'Test manufacturer'}});
 fireEvent.change(screen.getByLabelText('Jurisdiction'),{target:{value:'TEST'}});
 fireEvent.change(screen.getByLabelText('Identifier explanation'),{target:{value:'Awaiting label'}});
 fireEvent.change(screen.getByLabelText('Action reason'),{target:{value:'New catalog draft'}});
 fireEvent.click(screen.getByRole('button',{name:'Create product draft'}));
 await waitFor(()=>expect(api).toHaveBeenCalledWith('/',expect.objectContaining({request_key:expect.any(String),data:expect.objectContaining({identifier_status:'unknown',identifier_value:'',identifier_reason:'Awaiting label'})})));
});
it('requires explicit review checks, reason and a review date before activation',async()=>{
 items=[product];render(<CatalogWorkspace mode="staff"/>);fireEvent.click(await screen.findByRole('button',{name:/TEST — Test product/}));
 const button=await screen.findByRole('button',{name:'Activate reviewed version'});
 expect((button as HTMLButtonElement).disabled).toBe(true);
 for(const name of ['Trade name and manufacturer match the sources','Identifier or not-applicable status matches the sources','Jurisdiction matches the evidence reviewed','Required source documents are current and reviewed'])fireEvent.click(screen.getByLabelText(name));
 fireEvent.change(screen.getByLabelText('Next source review due'),{target:{value:'2099-01-01T12:00'}});
 fireEvent.change(screen.getByLabelText('Action reason'),{target:{value:'Compared source evidence'}});fireEvent.click(button);
 await waitFor(()=>expect(api).toHaveBeenCalledWith('/product-1/activate',expect.objectContaining({revision:1,version:4,checks:expect.objectContaining({documents_current:true}),review_due_at:expect.any(String)})));
});
it('hides verification controls from office staff without manager authority',async()=>{
 role='DISPATCHER';items=[product];render(<CatalogWorkspace mode="staff"/>);fireEvent.click(await screen.findByRole('button',{name:/TEST — Test product/}));
 await screen.findByText(/Status: in review/);expect(screen.queryByRole('button',{name:'Activate reviewed version'})).toBeNull();
});
it('provides a job-scoped technician reference without editing or publication controls',async()=>{
 items=[{...product,versions:[{...product.versions[0],status:'active'}]}];role='TECHNICIAN';render(<CatalogWorkspace mode="technician" jobId="job-1"/>);
 fireEvent.click(await screen.findByRole('button',{name:/TEST — Test product/}));await screen.findByLabelText('Trade name');
 expect(api).toHaveBeenCalledWith('/product-1?job_id=job-1');expect(screen.queryByRole('button',{name:'Save draft'})).toBeNull();expect(screen.queryByRole('button',{name:'Activate reviewed version'})).toBeNull();
});
it('retains the same key and payload when retrying an unconfirmed create',async()=>{
 const original=api.getMockImplementation()!;let interrupted=true;
 api.mockImplementation(async(path,body)=>{if(body&&interrupted)throw new CatalogError(0,'Connection interrupted');return original(path,body);});
 render(<CatalogWorkspace mode="staff"/>);await screen.findByText(/No products match/);
 fireEvent.change(screen.getByLabelText('Permanent product code'),{target:{value:'TEST'}});fireEvent.change(screen.getByLabelText('Action reason'),{target:{value:'Create draft'}});
 fireEvent.click(screen.getByRole('button',{name:'Create product draft'}));await screen.findByRole('button',{name:'Retry unconfirmed action'});
 const first=api.mock.calls.find(([path])=>path==='/')?.[1];interrupted=false;fireEvent.click(screen.getByRole('button',{name:'Retry unconfirmed action'}));
 await waitFor(()=>expect(api.mock.calls.filter(([path])=>path==='/')).toHaveLength(2));expect(api.mock.calls.filter(([path])=>path==='/')[1][1]).toEqual(first);
});
it('loads and displays the catalog compliance summary',async()=>{
 render(<CatalogWorkspace mode="staff"/>);await screen.findByText(/No products match/);
 fireEvent.click(screen.getByRole('button',{name:'Load compliance summary'}));
 await screen.findByRole('region',{name:'Catalog compliance summary'});
 expect(screen.getByText(/Total products: 12/)).toBeTruthy();
 expect(screen.getByText(/Active verified: 9/)).toBeTruthy();
});
