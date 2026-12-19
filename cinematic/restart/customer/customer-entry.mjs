// Public desktop launcher only: no user data, token or shared session.
const launcher=document.createElement('a');
launcher.className='wd-btn';
launcher.href='../customer/';
launcher.target='_blank';
launcher.rel='noopener noreferrer';
launcher.textContent='Unternehmensbüro ↗';
const target=document.querySelector('.wd-quick');
if(target)target.append(launcher);
else{
 const holder=document.createElement('div');
 holder.style.cssText='position:fixed;right:12px;bottom:60px;z-index:1000;background:#101d2c;color:white;padding:10px;border-radius:8px';
 launcher.style.color='#9de8ff';holder.append(launcher);document.body.append(holder);
}
