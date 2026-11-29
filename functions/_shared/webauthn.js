const encoder=new TextEncoder();
const decoder=new TextDecoder();
export const b64u=(bytes)=>{let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');};
export const unb64u=(value)=>{const s=String(value||'').replace(/-/g,'+').replace(/_/g,'/');const raw=atob(s+'='.repeat((4-s.length%4)%4));return Uint8Array.from(raw,c=>c.charCodeAt(0));};
export const randomChallenge=()=>b64u(crypto.getRandomValues(new Uint8Array(32)));
export const digest=async(bytes)=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
export const concat=(a,b)=>{const out=new Uint8Array(a.length+b.length);out.set(a);out.set(b,a.length);return out;};
export function decodeCbor(bytes,start=0){
 let offset=start;
 const readLength=(ai)=>{if(ai<24)return ai;if(ai===24)return bytes[offset++];if(ai===25){const n=(bytes[offset]<<8)|bytes[offset+1];offset+=2;return n;}if(ai===26){const n=new DataView(bytes.buffer,bytes.byteOffset+offset,4).getUint32(0);offset+=4;return n;}if(ai===27){const n=new DataView(bytes.buffer,bytes.byteOffset+offset,8).getBigUint64(0);offset+=8;return Number(n);}throw new Error('Unsupported CBOR length');};
 const parse=()=>{const first=bytes[offset++];const major=first>>5,ai=first&31;if(major===0)return readLength(ai);if(major===1)return -1-readLength(ai);if(major===2){const n=readLength(ai);const v=bytes.slice(offset,offset+n);offset+=n;return v;}if(major===3){const n=readLength(ai);const v=decoder.decode(bytes.slice(offset,offset+n));offset+=n;return v;}if(major===4){const n=readLength(ai),a=[];for(let i=0;i<n;i++)a.push(parse());return a;}if(major===5){const n=readLength(ai),m=new Map();for(let i=0;i<n;i++)m.set(parse(),parse());return m;}if(major===7){if(ai===20)return false;if(ai===21)return true;if(ai===22)return null;}throw new Error('Unsupported CBOR value');};
 const value=parse();return {value,offset};
}
export function parseClientData(encoded,expectedType,challenge,origin){const bytes=unb64u(encoded);const data=JSON.parse(decoder.decode(bytes));if(data.type!==expectedType||data.challenge!==challenge||data.origin!==origin)throw new Error('Passkey challenge or origin validation failed.');return bytes;}
export function parseRegistration(attestationBytes){
 const decoded=decodeCbor(attestationBytes).value;const fmt=decoded instanceof Map?decoded.get('fmt'):decoded.fmt;if(fmt!=='none')throw new Error('Only privacy-preserving none-attestation passkeys are accepted.');const authData=decoded instanceof Map?decoded.get('authData'):decoded.authData;
 if(!(authData instanceof Uint8Array)||authData.length<55)throw new Error('Passkey attestation data is incomplete.');
 const flags=authData[32];if(!(flags&0x01)||!(flags&0x04)||!(flags&0x40))throw new Error('The authenticator must verify the user and provide a resident credential.');
 const credentialLength=(authData[53]<<8)|authData[54];const credentialId=authData.slice(55,55+credentialLength);const cose=decodeCbor(authData,55+credentialLength).value;
 const kty=cose.get(1),alg=cose.get(3),curve=cose.get(-1),x=cose.get(-2),y=cose.get(-3);
 if(kty!==2||alg!==-7||curve!==1||!(x instanceof Uint8Array)||!(y instanceof Uint8Array))throw new Error('Only ES256 P-256 passkeys are supported by this service.');
 const jwk={kty:'EC',crv:'P-256',x:b64u(x),y:b64u(y),ext:true};
 return {authData,credentialId,signCount:new DataView(authData.buffer,authData.byteOffset+33,4).getUint32(0),jwk};
}
export function derToRaw(signature){
 const s=signature;if(s.length===64)return s;
 if(s[0]!==0x30)throw new Error('Invalid ECDSA signature encoding.');
 let i=2;if(s[i++]!==0x02)throw new Error('Invalid ECDSA signature.');const rLen=s[i++];let r=s.slice(i,i+rLen);i+=rLen;if(s[i++]!==0x02)throw new Error('Invalid ECDSA signature.');const tLen=s[i++];let t=s.slice(i,i+tLen);
 const trim=v=>{while(v.length>32&&v[0]===0)v=v.slice(1);if(v.length>32)throw new Error('Invalid ECDSA integer.');const out=new Uint8Array(32);out.set(v,32-v.length);return out;};
 return concat(trim(r),trim(t));
}
