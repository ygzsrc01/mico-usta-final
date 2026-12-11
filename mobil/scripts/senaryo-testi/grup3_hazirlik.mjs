// Grup 3 öncesi: ikinci bir talep açar ve aktif talepleri test ustasına atar (yönetici API'siyle).
const API=process.env.API||"http://localhost:3000";
const j=async(m,p,t,b)=>(await fetch(API+p,{method:m,headers:{"Content-Type":"application/json",...(t?{Authorization:"Bearer "+t}:{})},body:b?JSON.stringify(b):undefined})).json();
const giris=async(tel)=>{const r=await j("POST","/api/auth/otp/request",null,{phone:tel}); return (await j("POST","/api/auth/otp/verify",null,{phone:tel,code:r.data.devCode})).data.accessToken};
const [m,y]=[await giris("+905000000001"),await giris("+905000000003")];
const tekne=(await j("GET","/api/boats",m)).data[0];
const mar=(await j("GET","/api/marinas")).data.find(x=>x.name.startsWith("Ataköy"));
const kat=(await j("GET","/api/categories")).data.find(k=>k.slug==="boya-ve-govde");
const gun=n=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul"}).format(new Date(Date.now()+n*864e5));
const t2=(await j("POST","/api/requests",m,{serviceCategoryId:kat.id,boatId:tekne.id,marinaId:mar.id,appointmentDate:gun(4),customerNote:"TEST sezon öncesi zehirli boya"})).data.serviceRequestId;
const usta=(await j("GET","/api/admin/technicians",y)).data[0];
const aktif=(await j("GET","/api/admin/requests?status=Requested",y)).data;
for (const t of aktif) console.log((await j("POST",`/api/admin/requests/${t.id}/assign`,y,{technicianId:usta.id})).data?.code, t.serviceNameSnapshot);
