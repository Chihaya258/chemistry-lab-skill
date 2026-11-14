/* 装置管口几何。连接只依据用户选择，不推断正确答案。 */
(function(root){'use strict';
var W=240,H=240,IN={x:12,y:70},OUT={x:228,y:70};
function id(ref){return ref.split('.')[0];}
function walk(start,connections,both){var found=new Set([start]),queue=[start];while(queue.length){var n=queue.shift();connections.forEach(function(c){var a=id(c.from),b=id(c.to),next=a===n?b:both&&b===n?a:null;if(next&&!found.has(next)){found.add(next);queue.push(next);}});}return found;}
function join(state,a,b){if(a===b)return {ok:false,reason:'不能连接自身'};var da=state.devices.find(function(d){return d.instanceId===a;}),db=state.devices.find(function(d){return d.instanceId===b;});if(!da||!db)return {ok:false,reason:'装置不存在'};
var from=a+'.out',to=b+'.in';var remaining=state.connections.filter(function(c){return c.from!==from&&c.to!==to;});var downstream=walk(b,remaining,false);if(downstream.has(a))return {ok:false,reason:'不能连接成闭环'};
var dx=da.x+OUT.x-db.x-IN.x,dy=da.y+OUT.y-db.y-IN.y;
state.devices.forEach(function(d){if(downstream.has(d.instanceId)){d.x+=dx;d.y+=dy;}});state.connections=remaining.concat([{from:from,to:to}]);return {ok:true,moved:Array.from(downstream)};}
function moveGroup(state,start,dx,dy){var group=walk(start,state.connections,true),members=state.devices.filter(function(d){return group.has(d.instanceId);});dx=Math.max(dx,12-Math.min.apply(null,members.map(function(d){return d.x;})));dy=Math.max(dy,12-Math.min.apply(null,members.map(function(d){return d.y;})));members.forEach(function(d){d.x+=dx;d.y+=dy;});return Array.from(group);}
function normalize(state){var done=new Set();function visit(a){if(done.has(a))return;done.add(a);state.connections.filter(function(c){return id(c.from)===a;}).forEach(function(c){var b=id(c.to),da=state.devices.find(function(d){return d.instanceId===a;}),db=state.devices.find(function(d){return d.instanceId===b;});if(da&&db&&!done.has(b)){db.x=da.x+OUT.x-IN.x;db.y=da.y;visit(b);}});}state.devices.filter(function(d){return !state.connections.some(function(c){return id(c.to)===d.instanceId;});}).forEach(function(d){visit(d.instanceId);});}
root.GAS_SNAP={W:W,H:H,input:IN,output:OUT,join:join,moveGroup:moveGroup,normalize:normalize};
})(typeof globalThis!=='undefined'?globalThis:this);
