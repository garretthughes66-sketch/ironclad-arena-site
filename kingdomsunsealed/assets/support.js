(function(){
var f=document.getElementById('contact-form');if(!f)return;
var api=String(window.WARCHIEF_API||'').replace(/\/+$/,'');
var st=document.getElementById('cf-status'),btn=document.getElementById('cf-send'),msg=document.getElementById('cf-message'),cnt=document.getElementById('cf-count');
if(!api){btn.disabled=true;st.textContent='This form opens soon. Until then please write to us in the game: Profile, Settings, Report a problem.'}
msg.addEventListener('input',function(){cnt.textContent=msg.value.length+' / 1000'});
f.addEventListener('submit',function(e){
e.preventDefault();if(!api)return;st.className='';
var m=msg.value.trim();
if(m.length<3){st.className='err';st.textContent='Please write at least 3 characters.';return}
if(m.length>1000){st.className='err';st.textContent='Please keep your message to 1000 characters or fewer.';return}
btn.disabled=true;st.textContent='Sending...';
var body={message:m,name:f.elements.name.value.trim(),contact:f.elements.contact.value.trim(),website:f.elements.website.value};
fetch(api+'/v1/contact',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
.then(function(r){return r.json().catch(function(){return {}}).then(function(j){return {ok:r.ok,status:r.status,j:j}})})
.then(function(x){
if(x.ok){st.className='ok';st.textContent='Thank you, your message was sent'+(x.j&&x.j.ref?' (reference '+x.j.ref+')':'')+'.';f.reset();cnt.textContent='0 / 1000'}
else{st.className='err';st.textContent=(x.j&&x.j.error&&x.j.error.message)||(x.status===429?'Too many messages. Please try again later.':'Something went wrong. Please try again later.')}
btn.disabled=false})
.catch(function(){st.className='err';st.textContent='Could not reach the server. Please check your connection and try again.';btn.disabled=false});
});
})();
