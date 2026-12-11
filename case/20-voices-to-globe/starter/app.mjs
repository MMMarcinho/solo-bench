const data=await (await fetch('./story.json')).json();
document.querySelector('#quote').textContent='“'+data.quotes[0].text+'”';
document.querySelector('#place').textContent=data.quotes[0].place;
