import {protectedRequest,type Schema} from '../session'
import {sign,type Keys} from '../vault-client'

export const challenge=(purpose:Schema['VaultPurpose']['purpose'])=>
  protectedRequest<Schema['VaultStatus']>('me/vault',{purpose},'POST')

export async function vaultRequest<T>(keys:Keys,binding:unknown,path:string,method:string,
  body?:unknown,headers:Record<string,string>={}) {
  const proof=await sign(await challenge('check'),keys,{},binding)
  return protectedRequest<T>(path,body,method,{...headers,'X-Vault-Proof':JSON.stringify(proof)})
}
