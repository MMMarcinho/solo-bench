import {directory} from './directory.mjs';
console.log(JSON.stringify(directory({groups:[
  {id:'east wing',title:'East',entries:[{id:'1',title:'Shared title'},{id:'draft',blank:true}]},
  {id:'west wing',title:'West',entries:[{id:'1',title:'Shared title'}]}
],active:{group:'east wing',id:'draft'}}),null,2));
