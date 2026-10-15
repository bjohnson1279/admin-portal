import { apiFetch } from '../../auth/apiClient';
export const recurringToken=()=>sessionStorage.getItem('crm_access_token');
export class RecurringError extends Error {constructor(public status:number,message:string){super(message);}}
const base=((import.meta as unknown as {env:Record<string,string>}).env.VITE_API_BASE_URL||'/api/v1').replace(/\/$/,'')+'/recurring';
export async function recurringApi<T>(path:string,body?:unknown):Promise<T>{
 const token=recurringToken();if(!token)throw new RecurringError(401,'Sign in through your organization to view recurring exceptions.');
 let response:Response;try{response=await apiFetch(base+path,{cache:'no-store',method:body===undefined?'GET':'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});}catch{throw new RecurringError(0,'Connection interrupted. Your action is not confirmed; retry when connected.');}
 if(recurringToken()!==token)throw new RecurringError(401,'Your session changed. Reload the exception queue.');
 let value:any;try{value=await response.json();}catch{throw new RecurringError(0,'Response could not be confirmed. Retry the same action.');}
 if(!response.ok)throw new RecurringError(response.status,value.error||value.detail||'Recurring request failed.');return value as T;
}
