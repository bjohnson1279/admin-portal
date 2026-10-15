import { apiFetch } from '../../auth/apiClient';
export const commercialToken=()=>sessionStorage.getItem('crm_access_token');
export class CommercialError extends Error {constructor(public status:number,message:string){super(message);}}
const base=((import.meta as unknown as {env:Record<string,string>}).env.VITE_API_BASE_URL||'/api/v1').replace(/\/$/,'')+'/commercial';
export async function commercialApi<T>(path:string,body?:unknown):Promise<T>{
 const token=commercialToken();if(!token)throw new CommercialError(401,'Sign in through your organization to view the commercial directory.');
 let response:Response;try{response=await apiFetch(base+path,{cache:'no-store',method:body===undefined?'GET':'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});}catch{throw new CommercialError(0,'Connection interrupted. Your action is not confirmed; retry when connected.');}
 if(commercialToken()!==token)throw new CommercialError(401,'Your session changed. Reload the commercial directory.');
 let value:any;try{value=await response.json();}catch{throw new CommercialError(0,'Response could not be confirmed. Retry the same action.');}
 if(!response.ok)throw new CommercialError(response.status,value.error||value.detail||'Commercial request failed.');return value as T;
}
