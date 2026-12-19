/*v0.5vv_20200413_syb_scopedata*/window.__wcc_version__='v0.5vv_20200413_syb_scopedata';window.__wcc_version_info__={"customComponents":true,"fixZeroRpx":true,"propValueDeepCopy":false};
var $gwxc
var $gaic={}
$gwx=function(path,global){
if(typeof global === 'undefined') global={};if(typeof __WXML_GLOBAL__ === 'undefined') {__WXML_GLOBAL__={};
}__WXML_GLOBAL__.modules = __WXML_GLOBAL__.modules || {};
function _(a,b){if(typeof(b)!='undefined')a.children.push(b);}
function _v(k){if(typeof(k)!='undefined')return {tag:'virtual','wxKey':k,children:[]};return {tag:'virtual',children:[]};}
function _n(tag){$gwxc++;if($gwxc>=16000){throw 'Dom limit exceeded, please check if there\'s any mistake you\'ve made.'};return {tag:'wx-'+tag,attr:{},children:[],n:[],raw:{},generics:{}}}
function _p(a,b){b&&a.properities.push(b);}
function _s(scope,env,key){return typeof(scope[key])!='undefined'?scope[key]:env[key]}
function _wp(m){console.warn("WXMLRT_$gwx:"+m)}
function _wl(tname,prefix){_wp(prefix+':-1:-1:-1: Template `' + tname + '` is being called recursively, will be stop.')}
$gwn=console.warn;
$gwl=console.log;
function $gwh()
{
function x()
{
}
x.prototype =
{
hn: function( obj, all )
{
if( typeof(obj) == 'object' )
{
var cnt=0;
var any1=false,any2=false;
for(var x in obj)
{
any1=any1|x==='__value__';
any2=any2|x==='__wxspec__';
cnt++;
if(cnt>2)break;
}
return cnt == 2 && any1 && any2 && ( all || obj.__wxspec__ !== 'm' || this.hn(obj.__value__) === 'h' ) ? "h" : "n";
}
return "n";
},
nh: function( obj, special )
{
return { __value__: obj, __wxspec__: special ? special : true }
},
rv: function( obj )
{
return this.hn(obj,true)==='n'?obj:this.rv(obj.__value__);
},
hm: function( obj )
{
if( typeof(obj) == 'object' )
{
var cnt=0;
var any1=false,any2=false;
for(var x in obj)
{
any1=any1|x==='__value__';
any2=any2|x==='__wxspec__';
cnt++;
if(cnt>2)break;
}
return cnt == 2 && any1 && any2 && (obj.__wxspec__ === 'm' || this.hm(obj.__value__) );
}
return false;
}
}
return new x;
}
wh=$gwh();
function $gstack(s){
var tmp=s.split('\n '+' '+' '+' ');
for(var i=0;i<tmp.length;++i){
if(0==i) continue;
if(")"===tmp[i][tmp[i].length-1])
tmp[i]=tmp[i].replace(/\s\(.*\)$/,"");
else
tmp[i]="at anonymous function";
}
return tmp.join('\n '+' '+' '+' ');
}
function $gwrt( should_pass_type_info )
{
function ArithmeticEv( ops, e, s, g, o )
{
var _f = false;
var rop = ops[0][1];
var _a,_b,_c,_d, _aa, _bb;
switch( rop )
{
case '?:':
_a = rev( ops[1], e, s, g, o, _f );
_c = should_pass_type_info && ( wh.hn(_a) === 'h' );
_d = wh.rv( _a ) ? rev( ops[2], e, s, g, o, _f ) : rev( ops[3], e, s, g, o, _f );
_d = _c && wh.hn( _d ) === 'n' ? wh.nh( _d, 'c' ) : _d;
return _d;
break;
case '&&':
_a = rev( ops[1], e, s, g, o, _f );
_c = should_pass_type_info && ( wh.hn(_a) === 'h' );
_d = wh.rv( _a ) ? rev( ops[2], e, s, g, o, _f ) : wh.rv( _a );
_d = _c && wh.hn( _d ) === 'n' ? wh.nh( _d, 'c' ) : _d;
return _d;
break;
case '||':
_a = rev( ops[1], e, s, g, o, _f );
_c = should_pass_type_info && ( wh.hn(_a) === 'h' );
_d = wh.rv( _a ) ? wh.rv(_a) : rev( ops[2], e, s, g, o, _f );
_d = _c && wh.hn( _d ) === 'n' ? wh.nh( _d, 'c' ) : _d;
return _d;
break;
case '+':
case '*':
case '/':
case '%':
case '|':
case '^':
case '&':
case '===':
case '==':
case '!=':
case '!==':
case '>=':
case '<=':
case '>':
case '<':
case '<<':
case '>>':
_a = rev( ops[1], e, s, g, o, _f );
_b = rev( ops[2], e, s, g, o, _f );
_c = should_pass_type_info && (wh.hn( _a ) === 'h' || wh.hn( _b ) === 'h');
switch( rop )
{
case '+':
_d = wh.rv( _a ) + wh.rv( _b );
break;
case '*':
_d = wh.rv( _a ) * wh.rv( _b );
break;
case '/':
_d = wh.rv( _a ) / wh.rv( _b );
break;
case '%':
_d = wh.rv( _a ) % wh.rv( _b );
break;
case '|':
_d = wh.rv( _a ) | wh.rv( _b );
break;
case '^':
_d = wh.rv( _a ) ^ wh.rv( _b );
break;
case '&':
_d = wh.rv( _a ) & wh.rv( _b );
break;
case '===':
_d = wh.rv( _a ) === wh.rv( _b );
break;
case '==':
_d = wh.rv( _a ) == wh.rv( _b );
break;
case '!=':
_d = wh.rv( _a ) != wh.rv( _b );
break;
case '!==':
_d = wh.rv( _a ) !== wh.rv( _b );
break;
case '>=':
_d = wh.rv( _a ) >= wh.rv( _b );
break;
case '<=':
_d = wh.rv( _a ) <= wh.rv( _b );
break;
case '>':
_d = wh.rv( _a ) > wh.rv( _b );
break;
case '<':
_d = wh.rv( _a ) < wh.rv( _b );
break;
case '<<':
_d = wh.rv( _a ) << wh.rv( _b );
break;
case '>>':
_d = wh.rv( _a ) >> wh.rv( _b );
break;
default:
break;
}
return _c ? wh.nh( _d, "c" ) : _d;
break;
case '-':
_a = ops.length === 3 ? rev( ops[1], e, s, g, o, _f ) : 0;
_b = ops.length === 3 ? rev( ops[2], e, s, g, o, _f ) : rev( ops[1], e, s, g, o, _f );
_c = should_pass_type_info && (wh.hn( _a ) === 'h' || wh.hn( _b ) === 'h');
_d = _c ? wh.rv( _a ) - wh.rv( _b ) : _a - _b;
return _c ? wh.nh( _d, "c" ) : _d;
break;
case '!':
_a = rev( ops[1], e, s, g, o, _f );
_c = should_pass_type_info && (wh.hn( _a ) == 'h');
_d = !wh.rv(_a);
return _c ? wh.nh( _d, "c" ) : _d;
case '~':
_a = rev( ops[1], e, s, g, o, _f );
_c = should_pass_type_info && (wh.hn( _a ) == 'h');
_d = ~wh.rv(_a);
return _c ? wh.nh( _d, "c" ) : _d;
default:
$gwn('unrecognized op' + rop );
}
}
function rev( ops, e, s, g, o, newap )
{
var op = ops[0];
var _f = false;
if ( typeof newap !== "undefined" ) o.ap = newap;
if( typeof(op)==='object' )
{
var vop=op[0];
var _a, _aa, _b, _bb, _c, _d, _s, _e, _ta, _tb, _td;
switch(vop)
{
case 2:
return ArithmeticEv(ops,e,s,g,o);
break;
case 4:
return rev( ops[1], e, s, g, o, _f );
break;
case 5:
switch( ops.length )
{
case 2:
_a = rev( ops[1],e,s,g,o,_f );
return should_pass_type_info?[_a]:[wh.rv(_a)];
return [_a];
break;
case 1:
return [];
break;
default:
_a = rev( ops[1],e,s,g,o,_f );
_b = rev( ops[2],e,s,g,o,_f );
_a.push(
should_pass_type_info ?
_b :
wh.rv( _b )
);
return _a;
break;
}
break;
case 6:
_a = rev(ops[1],e,s,g,o);
var ap = o.ap;
_ta = wh.hn(_a)==='h';
_aa = _ta ? wh.rv(_a) : _a;
o.is_affected |= _ta;
if( should_pass_type_info )
{
if( _aa===null || typeof(_aa) === 'undefined' )
{
return _ta ? wh.nh(undefined, 'e') : undefined;
}
_b = rev(ops[2],e,s,g,o,_f);
_tb = wh.hn(_b) === 'h';
_bb = _tb ? wh.rv(_b) : _b;
o.ap = ap;
o.is_affected |= _tb;
if( _bb===null || typeof(_bb) === 'undefined' ||
_bb === "__proto__" || _bb === "prototype" || _bb === "caller" )
{
return (_ta || _tb) ? wh.nh(undefined, 'e') : undefined;
}
_d = _aa[_bb];
if ( typeof _d === 'function' && !ap ) _d = undefined;
_td = wh.hn(_d)==='h';
o.is_affected |= _td;
return (_ta || _tb) ? (_td ? _d : wh.nh(_d, 'e')) : _d;
}
else
{
if( _aa===null || typeof(_aa) === 'undefined' )
{
return undefined;
}
_b = rev(ops[2],e,s,g,o,_f);
_tb = wh.hn(_b) === 'h';
_bb = _tb ? wh.rv(_b) : _b;
o.ap = ap;
o.is_affected |= _tb;
if( _bb===null || typeof(_bb) === 'undefined' ||
_bb === "__proto__" || _bb === "prototype" || _bb === "caller" )
{
return undefined;
}
_d = _aa[_bb];
if ( typeof _d === 'function' && !ap ) _d = undefined;
_td = wh.hn(_d)==='h';
o.is_affected |= _td;
return _td ? wh.rv(_d) : _d;
}
case 7:
switch(ops[1][0])
{
case 11:
o.is_affected |= wh.hn(g)==='h';
return g;
case 3:
_s = wh.rv( s );
_e = wh.rv( e );
_b = ops[1][1];
if (g && g.f && g.f.hasOwnProperty(_b) )
{
_a = g.f;
o.ap = true;
}
else
{
_a = _s && _s.hasOwnProperty(_b) ?
s : (_e && _e.hasOwnProperty(_b) ? e : undefined );
}
if( should_pass_type_info )
{
if( _a )
{
_ta = wh.hn(_a) === 'h';
_aa = _ta ? wh.rv( _a ) : _a;
_d = _aa[_b];
_td = wh.hn(_d) === 'h';
o.is_affected |= _ta || _td;
_d = _ta && !_td ? wh.nh(_d,'e') : _d;
return _d;
}
}
else
{
if( _a )
{
_ta = wh.hn(_a) === 'h';
_aa = _ta ? wh.rv( _a ) : _a;
_d = _aa[_b];
_td = wh.hn(_d) === 'h';
o.is_affected |= _ta || _td;
return wh.rv(_d);
}
}
return undefined;
}
break;
case 8:
_a = {};
_a[ops[1]] = rev(ops[2],e,s,g,o,_f);
return _a;
break;
case 9:
_a = rev(ops[1],e,s,g,o,_f);
_b = rev(ops[2],e,s,g,o,_f);
function merge( _a, _b, _ow )
{
var ka, _bbk;
_ta = wh.hn(_a)==='h';
_tb = wh.hn(_b)==='h';
_aa = wh.rv(_a);
_bb = wh.rv(_b);
for(var k in _bb)
{
if ( _ow || !_aa.hasOwnProperty(k) )
{
_aa[k] = should_pass_type_info ? (_tb ? wh.nh(_bb[k],'e') : _bb[k]) : wh.rv(_bb[k]);
}
}
return _a;
}
var _c = _a
var _ow = true
if ( typeof(ops[1][0]) === "object" && ops[1][0][0] === 10 ) {
_a = _b
_b = _c
_ow = false
}
if ( typeof(ops[1][0]) === "object" && ops[1][0][0] === 10 ) {
var _r = {}
return merge( merge( _r, _a, _ow ), _b, _ow );
}
else
return merge( _a, _b, _ow );
break;
case 10:
_a = rev(ops[1],e,s,g,o,_f);
_a = should_pass_type_info ? _a : wh.rv( _a );
return _a ;
break;
case 12:
var _r;
_a = rev(ops[1],e,s,g,o);
if ( !o.ap )
{
return should_pass_type_info && wh.hn(_a)==='h' ? wh.nh( _r, 'f' ) : _r;
}
var ap = o.ap;
_b = rev(ops[2],e,s,g,o,_f);
o.ap = ap;
_ta = wh.hn(_a)==='h';
_tb = _ca(_b);
_aa = wh.rv(_a);
_bb = wh.rv(_b); snap_bb=$gdc(_bb,"nv_");
try{
_r = typeof _aa === "function" ? $gdc(_aa.apply(null, snap_bb)) : undefined;
} catch (e){
e.message = e.message.replace(/nv_/g,"");
e.stack = e.stack.substring(0,e.stack.indexOf("\n", e.stack.lastIndexOf("at nv_")));
e.stack = e.stack.replace(/\snv_/g," ");
e.stack = $gstack(e.stack);
if(g.debugInfo)
{
e.stack += "\n "+" "+" "+" at "+g.debugInfo[0]+":"+g.debugInfo[1]+":"+g.debugInfo[2];
console.error(e);
}
_r = undefined;
}
return should_pass_type_info && (_tb || _ta) ? wh.nh( _r, 'f' ) : _r;
}
}
else
{
if( op === 3 || op === 1) return ops[1];
else if( op === 11 )
{
var _a='';
for( var i = 1 ; i < ops.length ; i++ )
{
var xp = wh.rv(rev(ops[i],e,s,g,o,_f));
_a += typeof(xp) === 'undefined' ? '' : xp;
}
return _a;
}
}
}
function wrapper( ops, e, s, g, o, newap )
{
if( ops[0] == '11182016' )
{
g.debugInfo = ops[2];
return rev( ops[1], e, s, g, o, newap );
}
else
{
g.debugInfo = null;
return rev( ops, e, s, g, o, newap );
}
}
return wrapper;
}
gra=$gwrt(true);
grb=$gwrt(false);
function TestTest( expr, ops, e,s,g, expect_a, expect_b, expect_affected )
{
{
var o = {is_affected:false};
var a = gra( ops, e,s,g, o );
if( JSON.stringify(a) != JSON.stringify( expect_a )
|| o.is_affected != expect_affected )
{
console.warn( "A. " + expr + " get result " + JSON.stringify(a) + ", " + o.is_affected + ", but " + JSON.stringify( expect_a ) + ", " + expect_affected + " is expected" );
}
}
{
var o = {is_affected:false};
var a = grb( ops, e,s,g, o );
if( JSON.stringify(a) != JSON.stringify( expect_b )
|| o.is_affected != expect_affected )
{
console.warn( "B. " + expr + " get result " + JSON.stringify(a) + ", " + o.is_affected + ", but " + JSON.stringify( expect_b ) + ", " + expect_affected + " is expected" );
}
}
}

function wfor( to_iter, func, env, _s, global, father, itemname, indexname, keyname )
{
var _n = wh.hn( to_iter ) === 'n';
var scope = wh.rv( _s );
var has_old_item = scope.hasOwnProperty(itemname);
var has_old_index = scope.hasOwnProperty(indexname);
var old_item = scope[itemname];
var old_index = scope[indexname];
var full = Object.prototype.toString.call(wh.rv(to_iter));
var type = full[8];
if( type === 'N' && full[10] === 'l' ) type = 'X';
var _y;
if( _n )
{
if( type === 'A' )
{
var r_iter_item;
for( var i = 0 ; i < to_iter.length ; i++ )
{
scope[itemname] = to_iter[i];
scope[indexname] = _n ? i : wh.nh(i, 'h');
r_iter_item = wh.rv(to_iter[i]);
var key = keyname && r_iter_item ? (keyname==="*this" ? r_iter_item : wh.rv(r_iter_item[keyname])) : undefined;
_y = _v(key);
_(father,_y);
func( env, scope, _y, global );
}
}
else if( type === 'O' )
{
var i = 0;
var r_iter_item;
for( var k in to_iter )
{
scope[itemname] = to_iter[k];
scope[indexname] = _n ? k : wh.nh(k, 'h');
r_iter_item = wh.rv(to_iter[k]);
var key = keyname && r_iter_item ? (keyname==="*this" ? r_iter_item : wh.rv(r_iter_item[keyname])) : undefined;
_y = _v(key);
_(father,_y);
func( env,scope,_y,global );
i++;
}
}
else if( type === 'S' )
{
for( var i = 0 ; i < to_iter.length ; i++ )
{
scope[itemname] = to_iter[i];
scope[indexname] = _n ? i : wh.nh(i, 'h');
_y = _v( to_iter[i] + i );
_(father,_y);
func( env,scope,_y,global );
}
}
else if( type === 'N' )
{
for( var i = 0 ; i < to_iter ; i++ )
{
scope[itemname] = i;
scope[indexname] = _n ? i : wh.nh(i, 'h');
_y = _v( i );
_(father,_y);
func(env,scope,_y,global);
}
}
else
{
}
}
else
{
var r_to_iter = wh.rv(to_iter);
var r_iter_item, iter_item;
if( type === 'A' )
{
for( var i = 0 ; i < r_to_iter.length ; i++ )
{
iter_item = r_to_iter[i];
iter_item = wh.hn(iter_item)==='n' ? wh.nh(iter_item,'h') : iter_item;
r_iter_item = wh.rv( iter_item );
scope[itemname] = iter_item
scope[indexname] = _n ? i : wh.nh(i, 'h');
var key = keyname && r_iter_item ? (keyname==="*this" ? r_iter_item : wh.rv(r_iter_item[keyname])) : undefined;
_y = _v(key);
_(father,_y);
func( env, scope, _y, global );
}
}
else if( type === 'O' )
{
var i=0;
for( var k in r_to_iter )
{
iter_item = r_to_iter[k];
iter_item = wh.hn(iter_item)==='n'? wh.nh(iter_item,'h') : iter_item;
r_iter_item = wh.rv( iter_item );
scope[itemname] = iter_item;
scope[indexname] = _n ? k : wh.nh(k, 'h');
var key = keyname && r_iter_item ? (keyname==="*this" ? r_iter_item : wh.rv(r_iter_item[keyname])) : undefined;
_y=_v(key);
_(father,_y);
func( env, scope, _y, global );
i++
}
}
else if( type === 'S' )
{
for( var i = 0 ; i < r_to_iter.length ; i++ )
{
iter_item = wh.nh(r_to_iter[i],'h');
scope[itemname] = iter_item;
scope[indexname] = _n ? i : wh.nh(i, 'h');
_y = _v( to_iter[i] + i );
_(father,_y);
func( env, scope, _y, global );
}
}
else if( type === 'N' )
{
for( var i = 0 ; i < r_to_iter ; i++ )
{
iter_item = wh.nh(i,'h');
scope[itemname] = iter_item;
scope[indexname]= _n ? i : wh.nh(i,'h');
_y = _v( i );
_(father,_y);
func(env,scope,_y,global);
}
}
else
{
}
}
if(has_old_item)
{
scope[itemname]=old_item;
}
else
{
delete scope[itemname];
}
if(has_old_index)
{
scope[indexname]=old_index;
}
else
{
delete scope[indexname];
}
}

function _ca(o)
{
if ( wh.hn(o) == 'h' ) return true;
if ( typeof o !== "object" ) return false;
for(var i in o){
if ( o.hasOwnProperty(i) ){
if (_ca(o[i])) return true;
}
}
return false;
}
function _da( node, attrname, opindex, raw, o )
{
var isaffected = false;
var value = $gdc( raw, "", 2 );
if ( o.ap && value && value.constructor===Function )
{
attrname = "$wxs:" + attrname;
node.attr["$gdc"] = $gdc;
}
if ( o.is_affected || _ca(raw) )
{
node.n.push( attrname );
node.raw[attrname] = raw;
}
node.attr[attrname] = value;
}
function _r( node, attrname, opindex, env, scope, global )
{
global.opindex=opindex;
var o = {}, _env;
var a = grb( z[opindex], env, scope, global, o );
_da( node, attrname, opindex, a, o );
}
function _rz( z, node, attrname, opindex, env, scope, global )
{
global.opindex=opindex;
var o = {}, _env;
var a = grb( z[opindex], env, scope, global, o );
_da( node, attrname, opindex, a, o );
}
function _o( opindex, env, scope, global )
{
global.opindex=opindex;
var nothing = {};
var r = grb( z[opindex], env, scope, global, nothing );
return (r&&r.constructor===Function) ? undefined : r;
}
function _oz( z, opindex, env, scope, global )
{
global.opindex=opindex;
var nothing = {};
var r = grb( z[opindex], env, scope, global, nothing );
return (r&&r.constructor===Function) ? undefined : r;
}
function _1( opindex, env, scope, global, o )
{
var o = o || {};
global.opindex=opindex;
return gra( z[opindex], env, scope, global, o );
}
function _1z( z, opindex, env, scope, global, o )
{
var o = o || {};
global.opindex=opindex;
return gra( z[opindex], env, scope, global, o );
}
function _2( opindex, func, env, scope, global, father, itemname, indexname, keyname )
{
var o = {};
var to_iter = _1( opindex, env, scope, global );
wfor( to_iter, func, env, scope, global, father, itemname, indexname, keyname );
}
function _2z( z, opindex, func, env, scope, global, father, itemname, indexname, keyname )
{
var o = {};
var to_iter = _1z( z, opindex, env, scope, global );
wfor( to_iter, func, env, scope, global, father, itemname, indexname, keyname );
}


function _m(tag,attrs,generics,env,scope,global)
{
var tmp=_n(tag);
var base=0;
for(var i = 0 ; i < attrs.length ; i+=2 )
{
if(base+attrs[i+1]<0)
{
tmp.attr[attrs[i]]=true;
}
else
{
_r(tmp,attrs[i],base+attrs[i+1],env,scope,global);
if(base===0)base=attrs[i+1];
}
}
for(var i=0;i<generics.length;i+=2)
{
if(base+generics[i+1]<0)
{
tmp.generics[generics[i]]="";
}
else
{
var $t=grb(z[base+generics[i+1]],env,scope,global);
if ($t!="") $t="wx-"+$t;
tmp.generics[generics[i]]=$t;
if(base===0)base=generics[i+1];
}
}
return tmp;
}
function _mz(z,tag,attrs,generics,env,scope,global)
{
var tmp=_n(tag);
var base=0;
for(var i = 0 ; i < attrs.length ; i+=2 )
{
if(base+attrs[i+1]<0)
{
tmp.attr[attrs[i]]=true;
}
else
{
_rz(z, tmp,attrs[i],base+attrs[i+1],env,scope,global);
if(base===0)base=attrs[i+1];
}
}
for(var i=0;i<generics.length;i+=2)
{
if(base+generics[i+1]<0)
{
tmp.generics[generics[i]]="";
}
else
{
var $t=grb(z[base+generics[i+1]],env,scope,global);
if ($t!="") $t="wx-"+$t;
tmp.generics[generics[i]]=$t;
if(base===0)base=generics[i+1];
}
}
return tmp;
}

var nf_init=function(){
if(typeof __WXML_GLOBAL__==="undefined"||undefined===__WXML_GLOBAL__.wxs_nf_init){
nf_init_Object();nf_init_Function();nf_init_Array();nf_init_String();nf_init_Boolean();nf_init_Number();nf_init_Math();nf_init_Date();nf_init_RegExp();
}
if(typeof __WXML_GLOBAL__!=="undefined") __WXML_GLOBAL__.wxs_nf_init=true;
};
var nf_init_Object=function(){
Object.defineProperty(Object.prototype,"nv_constructor",{writable:true,value:"Object"})
Object.defineProperty(Object.prototype,"nv_toString",{writable:true,value:function(){return "[object Object]"}})
}
var nf_init_Function=function(){
Object.defineProperty(Function.prototype,"nv_constructor",{writable:true,value:"Function"})
Object.defineProperty(Function.prototype,"nv_length",{get:function(){return this.length;},set:function(){}});
Object.defineProperty(Function.prototype,"nv_toString",{writable:true,value:function(){return "[function Function]"}})
}
var nf_init_Array=function(){
Object.defineProperty(Array.prototype,"nv_toString",{writable:true,value:function(){return this.nv_join();}})
Object.defineProperty(Array.prototype,"nv_join",{writable:true,value:function(s){
s=undefined==s?',':s;
var r="";
for(var i=0;i<this.length;++i){
if(0!=i) r+=s;
if(null==this[i]||undefined==this[i]) r+='';
else if(typeof this[i]=='function') r+=this[i].nv_toString();
else if(typeof this[i]=='object'&&this[i].nv_constructor==="Array") r+=this[i].nv_join();
else r+=this[i].toString();
}
return r;
}})
Object.defineProperty(Array.prototype,"nv_constructor",{writable:true,value:"Array"})
Object.defineProperty(Array.prototype,"nv_concat",{writable:true,value:Array.prototype.concat})
Object.defineProperty(Array.prototype,"nv_pop",{writable:true,value:Array.prototype.pop})
Object.defineProperty(Array.prototype,"nv_push",{writable:true,value:Array.prototype.push})
Object.defineProperty(Array.prototype,"nv_reverse",{writable:true,value:Array.prototype.reverse})
Object.defineProperty(Array.prototype,"nv_shift",{writable:true,value:Array.prototype.shift})
Object.defineProperty(Array.prototype,"nv_slice",{writable:true,value:Array.prototype.slice})
Object.defineProperty(Array.prototype,"nv_sort",{writable:true,value:Array.prototype.sort})
Object.defineProperty(Array.prototype,"nv_splice",{writable:true,value:Array.prototype.splice})
Object.defineProperty(Array.prototype,"nv_unshift",{writable:true,value:Array.prototype.unshift})
Object.defineProperty(Array.prototype,"nv_indexOf",{writable:true,value:Array.prototype.indexOf})
Object.defineProperty(Array.prototype,"nv_lastIndexOf",{writable:true,value:Array.prototype.lastIndexOf})
Object.defineProperty(Array.prototype,"nv_every",{writable:true,value:Array.prototype.every})
Object.defineProperty(Array.prototype,"nv_some",{writable:true,value:Array.prototype.some})
Object.defineProperty(Array.prototype,"nv_forEach",{writable:true,value:Array.prototype.forEach})
Object.defineProperty(Array.prototype,"nv_map",{writable:true,value:Array.prototype.map})
Object.defineProperty(Array.prototype,"nv_filter",{writable:true,value:Array.prototype.filter})
Object.defineProperty(Array.prototype,"nv_reduce",{writable:true,value:Array.prototype.reduce})
Object.defineProperty(Array.prototype,"nv_reduceRight",{writable:true,value:Array.prototype.reduceRight})
Object.defineProperty(Array.prototype,"nv_length",{get:function(){return this.length;},set:function(value){this.length=value;}});
}
var nf_init_String=function(){
Object.defineProperty(String.prototype,"nv_constructor",{writable:true,value:"String"})
Object.defineProperty(String.prototype,"nv_toString",{writable:true,value:String.prototype.toString})
Object.defineProperty(String.prototype,"nv_valueOf",{writable:true,value:String.prototype.valueOf})
Object.defineProperty(String.prototype,"nv_charAt",{writable:true,value:String.prototype.charAt})
Object.defineProperty(String.prototype,"nv_charCodeAt",{writable:true,value:String.prototype.charCodeAt})
Object.defineProperty(String.prototype,"nv_concat",{writable:true,value:String.prototype.concat})
Object.defineProperty(String.prototype,"nv_indexOf",{writable:true,value:String.prototype.indexOf})
Object.defineProperty(String.prototype,"nv_lastIndexOf",{writable:true,value:String.prototype.lastIndexOf})
Object.defineProperty(String.prototype,"nv_localeCompare",{writable:true,value:String.prototype.localeCompare})
Object.defineProperty(String.prototype,"nv_match",{writable:true,value:String.prototype.match})
Object.defineProperty(String.prototype,"nv_replace",{writable:true,value:String.prototype.replace})
Object.defineProperty(String.prototype,"nv_search",{writable:true,value:String.prototype.search})
Object.defineProperty(String.prototype,"nv_slice",{writable:true,value:String.prototype.slice})
Object.defineProperty(String.prototype,"nv_split",{writable:true,value:String.prototype.split})
Object.defineProperty(String.prototype,"nv_substring",{writable:true,value:String.prototype.substring})
Object.defineProperty(String.prototype,"nv_toLowerCase",{writable:true,value:String.prototype.toLowerCase})
Object.defineProperty(String.prototype,"nv_toLocaleLowerCase",{writable:true,value:String.prototype.toLocaleLowerCase})
Object.defineProperty(String.prototype,"nv_toUpperCase",{writable:true,value:String.prototype.toUpperCase})
Object.defineProperty(String.prototype,"nv_toLocaleUpperCase",{writable:true,value:String.prototype.toLocaleUpperCase})
Object.defineProperty(String.prototype,"nv_trim",{writable:true,value:String.prototype.trim})
Object.defineProperty(String.prototype,"nv_length",{get:function(){return this.length;},set:function(value){this.length=value;}});
}
var nf_init_Boolean=function(){
Object.defineProperty(Boolean.prototype,"nv_constructor",{writable:true,value:"Boolean"})
Object.defineProperty(Boolean.prototype,"nv_toString",{writable:true,value:Boolean.prototype.toString})
Object.defineProperty(Boolean.prototype,"nv_valueOf",{writable:true,value:Boolean.prototype.valueOf})
}
var nf_init_Number=function(){
Object.defineProperty(Number,"nv_MAX_VALUE",{writable:false,value:Number.MAX_VALUE})
Object.defineProperty(Number,"nv_MIN_VALUE",{writable:false,value:Number.MIN_VALUE})
Object.defineProperty(Number,"nv_NEGATIVE_INFINITY",{writable:false,value:Number.NEGATIVE_INFINITY})
Object.defineProperty(Number,"nv_POSITIVE_INFINITY",{writable:false,value:Number.POSITIVE_INFINITY})
Object.defineProperty(Number.prototype,"nv_constructor",{writable:true,value:"Number"})
Object.defineProperty(Number.prototype,"nv_toString",{writable:true,value:Number.prototype.toString})
Object.defineProperty(Number.prototype,"nv_toLocaleString",{writable:true,value:Number.prototype.toLocaleString})
Object.defineProperty(Number.prototype,"nv_valueOf",{writable:true,value:Number.prototype.valueOf})
Object.defineProperty(Number.prototype,"nv_toFixed",{writable:true,value:Number.prototype.toFixed})
Object.defineProperty(Number.prototype,"nv_toExponential",{writable:true,value:Number.prototype.toExponential})
Object.defineProperty(Number.prototype,"nv_toPrecision",{writable:true,value:Number.prototype.toPrecision})
}
var nf_init_Math=function(){
Object.defineProperty(Math,"nv_E",{writable:false,value:Math.E})
Object.defineProperty(Math,"nv_LN10",{writable:false,value:Math.LN10})
Object.defineProperty(Math,"nv_LN2",{writable:false,value:Math.LN2})
Object.defineProperty(Math,"nv_LOG2E",{writable:false,value:Math.LOG2E})
Object.defineProperty(Math,"nv_LOG10E",{writable:false,value:Math.LOG10E})
Object.defineProperty(Math,"nv_PI",{writable:false,value:Math.PI})
Object.defineProperty(Math,"nv_SQRT1_2",{writable:false,value:Math.SQRT1_2})
Object.defineProperty(Math,"nv_SQRT2",{writable:false,value:Math.SQRT2})
Object.defineProperty(Math,"nv_abs",{writable:false,value:Math.abs})
Object.defineProperty(Math,"nv_acos",{writable:false,value:Math.acos})
Object.defineProperty(Math,"nv_asin",{writable:false,value:Math.asin})
Object.defineProperty(Math,"nv_atan",{writable:false,value:Math.atan})
Object.defineProperty(Math,"nv_atan2",{writable:false,value:Math.atan2})
Object.defineProperty(Math,"nv_ceil",{writable:false,value:Math.ceil})
Object.defineProperty(Math,"nv_cos",{writable:false,value:Math.cos})
Object.defineProperty(Math,"nv_exp",{writable:false,value:Math.exp})
Object.defineProperty(Math,"nv_floor",{writable:false,value:Math.floor})
Object.defineProperty(Math,"nv_log",{writable:false,value:Math.log})
Object.defineProperty(Math,"nv_max",{writable:false,value:Math.max})
Object.defineProperty(Math,"nv_min",{writable:false,value:Math.min})
Object.defineProperty(Math,"nv_pow",{writable:false,value:Math.pow})
Object.defineProperty(Math,"nv_random",{writable:false,value:Math.random})
Object.defineProperty(Math,"nv_round",{writable:false,value:Math.round})
Object.defineProperty(Math,"nv_sin",{writable:false,value:Math.sin})
Object.defineProperty(Math,"nv_sqrt",{writable:false,value:Math.sqrt})
Object.defineProperty(Math,"nv_tan",{writable:false,value:Math.tan})
}
var nf_init_Date=function(){
Object.defineProperty(Date.prototype,"nv_constructor",{writable:true,value:"Date"})
Object.defineProperty(Date,"nv_parse",{writable:true,value:Date.parse})
Object.defineProperty(Date,"nv_UTC",{writable:true,value:Date.UTC})
Object.defineProperty(Date,"nv_now",{writable:true,value:Date.now})
Object.defineProperty(Date.prototype,"nv_toString",{writable:true,value:Date.prototype.toString})
Object.defineProperty(Date.prototype,"nv_toDateString",{writable:true,value:Date.prototype.toDateString})
Object.defineProperty(Date.prototype,"nv_toTimeString",{writable:true,value:Date.prototype.toTimeString})
Object.defineProperty(Date.prototype,"nv_toLocaleString",{writable:true,value:Date.prototype.toLocaleString})
Object.defineProperty(Date.prototype,"nv_toLocaleDateString",{writable:true,value:Date.prototype.toLocaleDateString})
Object.defineProperty(Date.prototype,"nv_toLocaleTimeString",{writable:true,value:Date.prototype.toLocaleTimeString})
Object.defineProperty(Date.prototype,"nv_valueOf",{writable:true,value:Date.prototype.valueOf})
Object.defineProperty(Date.prototype,"nv_getTime",{writable:true,value:Date.prototype.getTime})
Object.defineProperty(Date.prototype,"nv_getFullYear",{writable:true,value:Date.prototype.getFullYear})
Object.defineProperty(Date.prototype,"nv_getUTCFullYear",{writable:true,value:Date.prototype.getUTCFullYear})
Object.defineProperty(Date.prototype,"nv_getMonth",{writable:true,value:Date.prototype.getMonth})
Object.defineProperty(Date.prototype,"nv_getUTCMonth",{writable:true,value:Date.prototype.getUTCMonth})
Object.defineProperty(Date.prototype,"nv_getDate",{writable:true,value:Date.prototype.getDate})
Object.defineProperty(Date.prototype,"nv_getUTCDate",{writable:true,value:Date.prototype.getUTCDate})
Object.defineProperty(Date.prototype,"nv_getDay",{writable:true,value:Date.prototype.getDay})
Object.defineProperty(Date.prototype,"nv_getUTCDay",{writable:true,value:Date.prototype.getUTCDay})
Object.defineProperty(Date.prototype,"nv_getHours",{writable:true,value:Date.prototype.getHours})
Object.defineProperty(Date.prototype,"nv_getUTCHours",{writable:true,value:Date.prototype.getUTCHours})
Object.defineProperty(Date.prototype,"nv_getMinutes",{writable:true,value:Date.prototype.getMinutes})
Object.defineProperty(Date.prototype,"nv_getUTCMinutes",{writable:true,value:Date.prototype.getUTCMinutes})
Object.defineProperty(Date.prototype,"nv_getSeconds",{writable:true,value:Date.prototype.getSeconds})
Object.defineProperty(Date.prototype,"nv_getUTCSeconds",{writable:true,value:Date.prototype.getUTCSeconds})
Object.defineProperty(Date.prototype,"nv_getMilliseconds",{writable:true,value:Date.prototype.getMilliseconds})
Object.defineProperty(Date.prototype,"nv_getUTCMilliseconds",{writable:true,value:Date.prototype.getUTCMilliseconds})
Object.defineProperty(Date.prototype,"nv_getTimezoneOffset",{writable:true,value:Date.prototype.getTimezoneOffset})
Object.defineProperty(Date.prototype,"nv_setTime",{writable:true,value:Date.prototype.setTime})
Object.defineProperty(Date.prototype,"nv_setMilliseconds",{writable:true,value:Date.prototype.setMilliseconds})
Object.defineProperty(Date.prototype,"nv_setUTCMilliseconds",{writable:true,value:Date.prototype.setUTCMilliseconds})
Object.defineProperty(Date.prototype,"nv_setSeconds",{writable:true,value:Date.prototype.setSeconds})
Object.defineProperty(Date.prototype,"nv_setUTCSeconds",{writable:true,value:Date.prototype.setUTCSeconds})
Object.defineProperty(Date.prototype,"nv_setMinutes",{writable:true,value:Date.prototype.setMinutes})
Object.defineProperty(Date.prototype,"nv_setUTCMinutes",{writable:true,value:Date.prototype.setUTCMinutes})
Object.defineProperty(Date.prototype,"nv_setHours",{writable:true,value:Date.prototype.setHours})
Object.defineProperty(Date.prototype,"nv_setUTCHours",{writable:true,value:Date.prototype.setUTCHours})
Object.defineProperty(Date.prototype,"nv_setDate",{writable:true,value:Date.prototype.setDate})
Object.defineProperty(Date.prototype,"nv_setUTCDate",{writable:true,value:Date.prototype.setUTCDate})
Object.defineProperty(Date.prototype,"nv_setMonth",{writable:true,value:Date.prototype.setMonth})
Object.defineProperty(Date.prototype,"nv_setUTCMonth",{writable:true,value:Date.prototype.setUTCMonth})
Object.defineProperty(Date.prototype,"nv_setFullYear",{writable:true,value:Date.prototype.setFullYear})
Object.defineProperty(Date.prototype,"nv_setUTCFullYear",{writable:true,value:Date.prototype.setUTCFullYear})
Object.defineProperty(Date.prototype,"nv_toUTCString",{writable:true,value:Date.prototype.toUTCString})
Object.defineProperty(Date.prototype,"nv_toISOString",{writable:true,value:Date.prototype.toISOString})
Object.defineProperty(Date.prototype,"nv_toJSON",{writable:true,value:Date.prototype.toJSON})
}
var nf_init_RegExp=function(){
Object.defineProperty(RegExp.prototype,"nv_constructor",{writable:true,value:"RegExp"})
Object.defineProperty(RegExp.prototype,"nv_exec",{writable:true,value:RegExp.prototype.exec})
Object.defineProperty(RegExp.prototype,"nv_test",{writable:true,value:RegExp.prototype.test})
Object.defineProperty(RegExp.prototype,"nv_toString",{writable:true,value:RegExp.prototype.toString})
Object.defineProperty(RegExp.prototype,"nv_source",{get:function(){return this.source;},set:function(){}});
Object.defineProperty(RegExp.prototype,"nv_global",{get:function(){return this.global;},set:function(){}});
Object.defineProperty(RegExp.prototype,"nv_ignoreCase",{get:function(){return this.ignoreCase;},set:function(){}});
Object.defineProperty(RegExp.prototype,"nv_multiline",{get:function(){return this.multiline;},set:function(){}});
Object.defineProperty(RegExp.prototype,"nv_lastIndex",{get:function(){return this.lastIndex;},set:function(v){this.lastIndex=v;}});
}
nf_init();
var nv_getDate=function(){var args=Array.prototype.slice.call(arguments);args.unshift(Date);return new(Function.prototype.bind.apply(Date, args));}
var nv_getRegExp=function(){var args=Array.prototype.slice.call(arguments);args.unshift(RegExp);return new(Function.prototype.bind.apply(RegExp, args));}
var nv_console={}
nv_console.nv_log=function(){var res="WXSRT:";for(var i=0;i<arguments.length;++i)res+=arguments[i]+" ";console.log(res);}
var nv_parseInt = parseInt, nv_parseFloat = parseFloat, nv_isNaN = isNaN, nv_isFinite = isFinite, nv_decodeURI = decodeURI, nv_decodeURIComponent = decodeURIComponent, nv_encodeURI = encodeURI, nv_encodeURIComponent = encodeURIComponent;
function $gdc(o,p,r) {
o=wh.rv(o);
if(o===null||o===undefined) return o;
if(o.constructor===String||o.constructor===Boolean||o.constructor===Number) return o;
if(o.constructor===Object){
var copy={};
for(var k in o)
if(o.hasOwnProperty(k))
if(undefined===p) copy[k.substring(3)]=$gdc(o[k],p,r);
else copy[p+k]=$gdc(o[k],p,r);
return copy;
}
if(o.constructor===Array){
var copy=[];
for(var i=0;i<o.length;i++) copy.push($gdc(o[i],p,r));
return copy;
}
if(o.constructor===Date){
var copy=new Date();
copy.setTime(o.getTime());
return copy;
}
if(o.constructor===RegExp){
var f="";
if(o.global) f+="g";
if(o.ignoreCase) f+="i";
if(o.multiline) f+="m";
return (new RegExp(o.source,f));
}
if(r&&o.constructor===Function){
if ( r == 1 ) return $gdc(o(),undefined, 2);
if ( r == 2 ) return o;
}
return null;
}
var nv_JSON={}
nv_JSON.nv_stringify=function(o){
JSON.stringify(o);
return JSON.stringify($gdc(o));
}
nv_JSON.nv_parse=function(o){
if(o===undefined) return undefined;
var t=JSON.parse(o);
return $gdc(t,'nv_');
}

function _af(p, a, r, c){
p.extraAttr = {"t_action": a, "t_rawid": r };
if ( typeof(c) != 'undefined' ) p.extraAttr.t_cid = c;
}

function _gv( )
{if( typeof( window.__webview_engine_version__) == 'undefined' ) return 0.0;
return window.__webview_engine_version__;}
function _ai(i,p,e,me,r,c){var x=_grp(p,e,me);if(x)i.push(x);else{i.push('');_wp(me+':import:'+r+':'+c+': Path `'+p+'` not found from `'+me+'`.')}}
function _grp(p,e,me){if(p[0]!='/'){var mepart=me.split('/');mepart.pop();var ppart=p.split('/');for(var i=0;i<ppart.length;i++){if( ppart[i]=='..')mepart.pop();else if(!ppart[i]||ppart[i]=='.')continue;else mepart.push(ppart[i]);}p=mepart.join('/');}if(me[0]=='.'&&p[0]=='/')p='.'+p;if(e[p])return p;if(e[p+'.wxml'])return p+'.wxml';}
function _gd(p,c,e,d){if(!c)return;if(d[p][c])return d[p][c];for(var x=e[p].i.length-1;x>=0;x--){if(e[p].i[x]&&d[e[p].i[x]][c])return d[e[p].i[x]][c]};for(var x=e[p].ti.length-1;x>=0;x--){var q=_grp(e[p].ti[x],e,p);if(q&&d[q][c])return d[q][c]}var ii=_gapi(e,p);for(var x=0;x<ii.length;x++){if(ii[x]&&d[ii[x]][c])return d[ii[x]][c]}for(var k=e[p].j.length-1;k>=0;k--)if(e[p].j[k]){for(var q=e[e[p].j[k]].ti.length-1;q>=0;q--){var pp=_grp(e[e[p].j[k]].ti[q],e,p);if(pp&&d[pp][c]){return d[pp][c]}}}}
function _gapi(e,p){if(!p)return [];if($gaic[p]){return $gaic[p]};var ret=[],q=[],h=0,t=0,put={},visited={};q.push(p);visited[p]=true;t++;while(h<t){var a=q[h++];for(var i=0;i<e[a].ic.length;i++){var nd=e[a].ic[i];var np=_grp(nd,e,a);if(np&&!visited[np]){visited[np]=true;q.push(np);t++;}}for(var i=0;a!=p&&i<e[a].ti.length;i++){var ni=e[a].ti[i];var nm=_grp(ni,e,a);if(nm&&!put[nm]){put[nm]=true;ret.push(nm);}}}$gaic[p]=ret;return ret;}
var $ixc={};function _ic(p,ent,me,e,s,r,gg){var x=_grp(p,ent,me);ent[me].j.push(x);if(x){if($ixc[x]){_wp('-1:include:-1:-1: `'+p+'` is being included in a loop, will be stop.');return;}$ixc[x]=true;try{ent[x].f(e,s,r,gg)}catch(e){}$ixc[x]=false;}else{_wp(me+':include:-1:-1: Included path `'+p+'` not found from `'+me+'`.')}}
function _w(tn,f,line,c){_wp(f+':template:'+line+':'+c+': Template `'+tn+'` not found.');}function _ev(dom){var changed=false;delete dom.properities;delete dom.n;if(dom.children){do{changed=false;var newch = [];for(var i=0;i<dom.children.length;i++){var ch=dom.children[i];if( ch.tag=='virtual'){changed=true;for(var j=0;ch.children&&j<ch.children.length;j++){newch.push(ch.children[j]);}}else { newch.push(ch); } } dom.children = newch; }while(changed);for(var i=0;i<dom.children.length;i++){_ev(dom.children[i]);}} return dom; }
function _tsd( root )
{
if( root.tag == "wx-wx-scope" )
{
root.tag = "virtual";
root.wxCkey = "11";
root['wxScopeData'] = root.attr['wx:scope-data'];
delete root.n;
delete root.raw;
delete root.generics;
delete root.attr;
}
for( var i = 0 ; root.children && i < root.children.length ; i++ )
{
_tsd( root.children[i] );
}
return root;
}

var e_={}
if(typeof(global.entrys)==='undefined')global.entrys={};e_=global.entrys;
var d_={}
if(typeof(global.defines)==='undefined')global.defines={};d_=global.defines;
var f_={}
if(typeof(global.modules)==='undefined')global.modules={};f_=global.modules || {};
var p_={}
__WXML_GLOBAL__.ops_cached = __WXML_GLOBAL__.ops_cached || {}
__WXML_GLOBAL__.ops_set = __WXML_GLOBAL__.ops_set || {};
__WXML_GLOBAL__.ops_init = __WXML_GLOBAL__.ops_init || {};
var z=__WXML_GLOBAL__.ops_set.$gwx || [];
function gz$gwx_1(){
if( __WXML_GLOBAL__.ops_cached.$gwx_1)return __WXML_GLOBAL__.ops_cached.$gwx_1
__WXML_GLOBAL__.ops_cached.$gwx_1=[];
(function(z){var a=11;function Z(ops){z.push(ops)}
Z([a,[3,'desk '],[[2,'?:'],[[7],[3,'small']],[1,'small'],[1,'']],[3,' '],[[2,'?:'],[[7],[3,'busy']],[1,'locked'],[1,'']],[3,' '],[[2,'?:'],[[7],[3,'problem']],[1,'failed'],[1,'']]])
Z([3,'row nav'])
Z([a,[3,'padding-top:'],[[7],[3,'top']],[3,'px;height:'],[[7],[3,'nav']],[3,'px']])
Z([3,'返回'])
Z([3,'back'])
Z([3,'square'])
Z([3,'/icons/back.svg'])
Z([3,'name'])
Z([3,'海报编辑'])
Z([[2,'&&'],[[2,'&&'],[[2,'!'],[[7],[3,'editing']]],[[2,'!'],[[7],[3,'comparing']]]],[[2,'!'],[[7],[3,'reviewing']]]])
Z([3,'compare'])
Z([3,'link nav-option'])
Z([3,'智能选稿'])
Z(z[9])
Z([3,'openTools'])
Z(z[11])
Z([3,'更多'])
Z([a,[3,'state '],[[2,'?:'],[[2,'==='],[[7],[3,'saveState']],[1,'保存失败']],[1,'warning'],[1,'']]])
Z([a,[[2,'||'],[[7],[3,'saveState']],[1,'点字可改']]])
Z([3,'stage'])
Z([3,'paper'])
Z([a,[3,'width:'],[[7],[3,'sheetWidth']],z[2][3],[[7],[3,'sheetHeight']],z[2][5]])
Z([3,'点字编辑，左滑抽卡，右滑撤销'])
Z([3,'touchCancel'])
Z([3,'touchEnd'])
Z([3,'touchMove'])
Z([3,'touchStart'])
Z([3,'poster'])
Z([3,'width:100%;height:100%'])
Z([3,'2d'])
Z([[2,'&&'],[[2,'&&'],[[2,'&&'],[[2,'==='],[[7],[3,'tab']],[1,'layers']],[[2,'!'],[[7],[3,'editing']]]],[[2,'!'],[[7],[3,'reviewing']]]],[[2,'!'],[[7],[3,'comparing']]]])
Z([[7],[3,'selection']])
Z([3,'selection'])
Z(z[31])
Z([[7],[3,'snapX']])
Z([3,'axis-x'])
Z([[7],[3,'snapY']])
Z([3,'axis-y'])
Z([[7],[3,'problem']])
Z([3,'notice'])
Z([a,[[7],[3,'problem']]])
Z([3,'retry'])
Z([3,'link'])
Z([3,'重新加载'])
Z([[7],[3,'busy']])
Z([3,'loading'])
Z([3,'loader'])
Z([a,[[7],[3,'status']]])
Z([[2,'!'],[[7],[3,'editing']]])
Z([3,'caption row'])
Z([[2,'&&'],[[2,'!'],[[7],[3,'comparing']]],[[2,'!'],[[7],[3,'reviewing']]]])
Z([3,'flex truncate'])
Z([a,[[2,'?:'],[[6],[[7],[3,'doc']],[3,'adopted']],[[2,'+'],[1,'已采用方案 '],[[6],[[7],[3,'doc']],[3,'adopted']]],[[7],[3,'styleName']]]])
Z([3,'edition'])
Z([a,[[2,'?:'],[[7],[3,'steps']],[[2,'+'],[[2,'+'],[1,' · '],[[7],[3,'steps']]],[1,' 步']],[1,'初稿']]])
Z(z[50])
Z([3,'选择画幅'])
Z([3,'showSizes'])
Z([3,'format'])
Z([a,[[6],[[7],[3,'format']],[3,'ratio']]])
Z(z[50])
Z([3,'编辑历史'])
Z([3,'showHistory'])
Z(z[5])
Z([3,'/icons/history.svg'])
Z(z[50])
Z([3,'撤销'])
Z([3,'undo'])
Z([3,'square audit-target'])
Z([[2,'!'],[[7],[3,'canUndo']]])
Z([3,'act-undo'])
Z([3,'/icons/undo.svg'])
Z(z[50])
Z([3,'重做'])
Z([3,'redo'])
Z(z[5])
Z([[2,'!'],[[7],[3,'canRedo']]])
Z([3,'/icons/redo.svg'])
Z([[2,'||'],[[7],[3,'comparing']],[[7],[3,'reviewing']]])
Z([3,'flex'])
Z([a,[[2,'?:'],[[7],[3,'original']],[1,'原稿'],[[2,'?:'],[[7],[3,'reviewing']],[1,'编辑历史'],[[2,'?:'],[[7],[3,'plan']],[1,'优化排版'],[1,'智能选稿']]]]])
Z(z[78])
Z([3,'releaseOriginal'])
Z(z[82])
Z([3,'holdOriginal'])
Z([3,'compare-btn'])
Z([[6],[[7],[3,'plan']],[3,'working']])
Z([3,'按住看原稿'])
Z([3,'全屏预览'])
Z([3,'preview'])
Z(z[5])
Z([3,'/icons/expand.svg'])
Z([[7],[3,'editing']])
Z([3,'dock editor entrance'])
Z([a,[3,'margin-bottom:'],[[2,'||'],[[7],[3,'keyboard']],[[7],[3,'inset']]],z[2][5]])
Z([3,'bar edit-head'])
Z([3,'closeCopy'])
Z([3,'取消'])
Z(z[7])
Z([3,'编辑文案'])
Z([3,'applyCopy'])
Z(z[42])
Z([3,'完成'])
Z([[2,'!'],[[7],[3,'freeEdit']]])
Z([3,'bar field-tabs'])
Z([[7],[3,'fields']])
Z([3,'id'])
Z([3,'pickField'])
Z([a,[3,'flex '],[[2,'?:'],[[2,'==='],[[6],[[7],[3,'field']],[3,'id']],[[6],[[7],[3,'item']],[3,'id']]],[1,'active'],[1,'']]])
Z([[6],[[7],[3,'item']],[3,'id']])
Z([a,[[6],[[7],[3,'item']],[3,'name']]])
Z([3,'muted free-note'])
Z([a,[[2,'?:'],[[7],[3,'placedEdit']],[1,'只改这一行 · 整段请到文案面板'],[1,'独立文字 · 抽卡时保留位置']]])
Z([1,false])
Z([3,'type'])
Z([3,'keyboardChange'])
Z([3,'input'])
Z([[6],[[7],[3,'field']],[3,'id']])
Z([1,true])
Z(z[118])
Z([[6],[[7],[3,'field']],[3,'max']])
Z([a,[3,'输入'],[[6],[[7],[3,'field']],[3,'name']]])
Z([[6],[[7],[3,'copy']],[[6],[[7],[3,'field']],[3,'id']]])
Z([3,'bar feedback'])
Z([a,z[108][1],[[2,'?:'],[[7],[3,'copyError']],[1,'warning'],[1,'']]])
Z([a,[[2,'||'],[[7],[3,'copyError']],[[2,'?:'],[[7],[3,'freeEdit']],[1,'完成后可拖动或双指缩放'],[1,'实时预览 · 主副标题至少保留一个']]]])
Z([a,[[7],[3,'count']],[3,' / '],[[6],[[7],[3,'field']],[3,'max']]])
Z([3,'dock'])
Z([a,[3,'padding-bottom:'],[[7],[3,'inset']],z[2][5]])
Z(z[50])
Z([3,'panel'])
Z([3,'tabs row'])
Z([[7],[3,'tabs']])
Z([3,'0'])
Z([3,'changeTab'])
Z([a,z[108][1],[[2,'?:'],[[2,'==='],[[7],[3,'tab']],[[6],[[7],[3,'item']],[1,0]]],[1,'active'],[1,'']]])
Z([[6],[[7],[3,'item']],[1,0]])
Z([[2,'==='],[[6],[[7],[3,'item']],[1,0]],[1,'ai']])
Z([3,'/icons/sparkle.svg'])
Z([a,[[6],[[7],[3,'item']],[1,1]],[3,'\n        ']])
Z([[2,'==='],[[7],[3,'tab']],[1,'style']])
Z([3,'strip'])
Z(z[118])
Z([[7],[3,'target']])
Z(z[118])
Z(z[113])
Z([3,'tiles'])
Z([[7],[3,'styles']])
Z(z[106])
Z([[6],[[7],[3,'item']],[3,'name']])
Z([3,'change'])
Z([a,[3,'tile '],[[2,'?:'],[[2,'==='],[[6],[[7],[3,'doc']],[3,'style']],[[6],[[7],[3,'item']],[3,'id']]],[1,'chosen'],[1,'']]])
Z([3,'style'])
Z(z[109])
Z([a,[3,'style-'],z[109]])
Z([3,'sample'])
Z([3,'aspectFill'])
Z([a,[3,'/assets/'],z[109],[3,'-preview.jpg']])
Z([[2,'==='],[[6],[[7],[3,'doc']],[3,'style']],[[6],[[7],[3,'item']],[3,'id']]])
Z([3,'check'])
Z([3,'✓'])
Z([a,[[6],[[7],[3,'item']],[3,'label']]])
Z([[2,'==='],[[7],[3,'tab']],[1,'copy']])
Z([3,'tools'])
Z([3,'row'])
Z([3,'editCopy'])
Z([3,'copy-line bar flex'])
Z(z[51])
Z([a,[[2,'||'],[[6],[[6],[[7],[3,'doc']],[3,'fields']],[3,'title']],[[6],[[6],[[7],[3,'doc']],[3,'fields']],[3,'zh']]]])
Z(z[42])
Z(z[99])
Z([3,'/icons/right.svg'])
Z([[6],[[7],[3,'doc']],[3,'photo']])
Z([3,'openAI'])
Z(z[42])
Z([3,'caption'])
Z([3,'帮我想标题'])
Z([[6],[[7],[3,'designNotes']],[3,'length']])
Z([3,'showDecisions'])
Z(z[42])
Z([3,'设计判断'])
Z([3,'bar palette'])
Z([3,'字色'])
Z([[7],[3,'inks']])
Z([3,'*this'])
Z([[2,'||'],[[7],[3,'item']],[1,'原配色']])
Z(z[150])
Z([a,[3,'swatch '],[[2,'?:'],[[2,'==='],[[6],[[7],[3,'doc']],[3,'ink']],[[7],[3,'item']]],[1,'picked'],[1,'']]])
Z([3,'ink'])
Z([[7],[3,'item']])
Z([3,'pigment'])
Z([a,[3,'background:'],[[2,'||'],[[7],[3,'item']],[1,'#faf9f5']]])
Z([a,[[2,'?:'],[[7],[3,'item']],[1,''],[1,'原']]])
Z([3,'muted help'])
Z([a,[[2,'?:'],[[7],[3,'layoutNote']],[[2,'+'],[1,'自动排版 · '],[[7],[3,'layoutNote']]],[1,'也可轻点海报上的文字直接修改']]])
Z([[2,'==='],[[7],[3,'tab']],[1,'layout']])
Z(z[163])
Z([3,'row layouts'])
Z([[7],[3,'compositions']])
Z(z[133])
Z(z[150])
Z([a,[3,'flex choice '],[[2,'?:'],[[2,'==='],[[6],[[7],[3,'doc']],[3,'composition']],[[6],[[7],[3,'item']],[1,0]]],[1,'selected'],[1,'']]])
Z([3,'composition'])
Z(z[136])
Z([a,[3,'diagram '],z[136]])
Z([3,'area'])
Z([3,'line'])
Z([a,[3,'\n            '],z[139][1],[3,'\n          ']])
Z([3,'bar'])
Z([3,'muted'])
Z([3,'切换构图后可撤销'])
Z([[2,'==='],[[7],[3,'tab']],[1,'size']])
Z(z[163])
Z(z[197])
Z([[7],[3,'sizes']])
Z(z[106])
Z(z[150])
Z([a,z[201][1],[[2,'?:'],[[2,'==='],[[6],[[7],[3,'format']],[3,'id']],[[6],[[7],[3,'item']],[3,'id']]],[1,'selected'],[1,'']]])
Z([3,'size'])
Z(z[109])
Z([3,'num'])
Z([a,[[6],[[7],[3,'item']],[3,'ratio']]])
Z([a,z[161][1],z[207][3]])
Z(z[209])
Z([a,[3,'导出 '],[[6],[[7],[3,'format']],[3,'width']],[3,' × '],[[6],[[7],[3,'format']],[3,'height']],[3,' px · 切换后请复核裁切和文字']])
Z([[2,'==='],[[7],[3,'tab']],[1,'layers']])
Z([3,'layer-tools'])
Z(z[164])
Z([3,'layerAction'])
Z([3,'link add-text'])
Z([3,'add'])
Z([3,'＋ 文字'])
Z([3,'layer-scroll flex'])
Z([a,[3,'layer-'],[[7],[3,'selected']]])
Z(z[118])
Z([3,'layer-row'])
Z([[7],[3,'rows']])
Z(z[106])
Z([3,'selectLayer'])
Z([[2,'?:'],[[2,'==='],[[7],[3,'selected']],[[6],[[7],[3,'item']],[3,'id']]],[1,'focus-layer'],[1,'']])
Z(z[109])
Z([a,z[233][1],z[109]])
Z([a,z[110][1],[[2,'?:'],[[6],[[7],[3,'item']],[3,'locked']],[1,' · 锁'],[[2,'?:'],[[6],[[7],[3,'item']],[3,'hidden']],[1,' · 隐'],[1,'']]]])
Z([3,'bar layer-bar'])
Z([3,'缩小'])
Z(z[228])
Z([3,'smaller'])
Z([[6],[[7],[3,'activeLayer']],[3,'locked']])
Z([3,'−'])
Z([a,[[7],[3,'zoom']],[3,'%']])
Z([3,'放大'])
Z(z[228])
Z([3,'larger'])
Z(z[247])
Z([3,'＋'])
Z(z[228])
Z([3,'audit-target'])
Z([3,'edit'])
Z(z[247])
Z([3,'act-edit'])
Z([3,'编辑'])
Z(z[228])
Z([3,'visible'])
Z([a,[[2,'?:'],[[6],[[7],[3,'activeLayer']],[3,'hidden']],[1,'显示'],[1,'隐藏']]])
Z(z[228])
Z([3,'lock'])
Z([a,[[2,'?:'],[[6],[[7],[3,'activeLayer']],[3,'locked']],[1,'解锁'],[1,'锁定']]])
Z(z[243])
Z(z[228])
Z([3,'front'])
Z(z[247])
Z([3,'置顶'])
Z(z[228])
Z(z[4])
Z(z[247])
Z([3,'置底'])
Z(z[228])
Z([3,'reset'])
Z(z[247])
Z([3,'复位'])
Z([[7],[3,'manual']])
Z(z[228])
Z([3,'warning'])
Z([3,'delete'])
Z(z[247])
Z([3,'删除'])
Z([[2,'==='],[[7],[3,'tab']],[1,'ai']])
Z([3,'tools ai-tools'])
Z(z[164])
Z(z[173])
Z([3,'flex choice'])
Z(z[175])
Z([3,'看图写文案'])
Z(z[209])
Z([3,'根据底图拟三稿'])
Z(z[173])
Z(z[290])
Z([3,'reference'])
Z([3,'参考图转稿'])
Z(z[209])
Z([3,'选图提取版式'])
Z(z[164])
Z(z[173])
Z(z[290])
Z([3,'palette'])
Z([3,'智能配色'])
Z(z[209])
Z([3,'从底图取色'])
Z(z[173])
Z(z[290])
Z([3,'generate'])
Z([3,'风格生图'])
Z(z[209])
Z([3,'生成或导入底图'])
Z(z[163])
Z(z[164])
Z([3,'photo'])
Z(z[156])
Z([[2,'||'],[[6],[[7],[3,'doc']],[3,'photo']],[[7],[3,'plate']]])
Z([3,'choosePhoto'])
Z(z[290])
Z([a,[[2,'?:'],[[6],[[7],[3,'doc']],[3,'photo']],[1,'更换照片'],[1,'相册或拍照']]])
Z(z[150])
Z([a,z[201][1],[[2,'?:'],[[2,'&&'],[[2,'!'],[[6],[[7],[3,'doc']],[3,'photo']]],[[2,'!'],[[6],[[7],[3,'doc']],[3,'artwork']]]],[1,'selected'],[1,'']]])
Z(z[316])
Z([3,''])
Z([3,'示范图'])
Z([[2,'||'],[[2,'==='],[[6],[[7],[3,'doc']],[3,'composition']],[1,'cover']],[[2,'==='],[[6],[[7],[3,'doc']],[3,'composition']],[1,'detail']]])
Z(z[164])
Z([[7],[3,'focuses']])
Z(z[133])
Z(z[150])
Z([a,[3,'flex position '],[[2,'?:'],[[2,'==='],[[6],[[7],[3,'doc']],[3,'focus']],[[6],[[7],[3,'item']],[1,0]]],[1,'link'],[1,'']]])
Z([3,'focus'])
Z(z[136])
Z([a,z[139][1]])
Z(z[209])
Z([3,'换图保留文案。在活动封面和单品特写中可调整取景。'])
Z([[7],[3,'plan']])
Z([3,'panel planning'])
Z([3,'layer-scroll'])
Z([a,[3,'method-'],[[6],[[7],[3,'plan']],[3,'method']]])
Z(z[118])
Z(z[235])
Z([[6],[[7],[3,'plan']],[3,'choices']])
Z(z[106])
Z(z[149])
Z([3,'adjustPlan'])
Z([[2,'?:'],[[2,'==='],[[6],[[7],[3,'item']],[3,'id']],[[6],[[7],[3,'plan']],[3,'method']]],[1,'focus-layer'],[1,'']])
Z(z[109])
Z(z[86])
Z([a,z[341][1],z[109]])
Z([a,z[161][1]])
Z([[2,'==='],[[6],[[7],[3,'plan']],[3,'method']],[1,'aesthetic_direction']])
Z([3,'row options'])
Z([[6],[[7],[3,'plan']],[3,'directions']])
Z(z[184])
Z(z[347])
Z([a,z[201][1],[[2,'?:'],[[2,'==='],[[7],[3,'item']],[[6],[[7],[3,'plan']],[3,'lens']]],[1,'selected'],[1,'']]])
Z([3,'lens'])
Z(z[189])
Z(z[86])
Z([a,[[7],[3,'item']]])
Z([[2,'&&'],[[2,'!=='],[[6],[[7],[3,'plan']],[3,'method']],[1,'material_guide']],[[2,'!=='],[[6],[[7],[3,'plan']],[3,'method']],[1,'visual_hierarchy']]])
Z(z[354])
Z(z[347])
Z(z[290])
Z([3,'lead'])
Z(z[86])
Z([3,'truncate'])
Z([a,[3,'主行 · '],[[6],[[7],[3,'plan']],[3,'main']]])
Z(z[347])
Z([3,'choice align'])
Z([3,'align'])
Z(z[86])
Z([a,[[6],[[7],[3,'plan']],[3,'align']]])
Z([3,'polite'])
Z([a,[3,'muted '],[[2,'?:'],[[6],[[7],[3,'plan']],[3,'error']],[1,'warning'],[1,'']]])
Z([a,[[2,'?:'],[[6],[[7],[3,'plan']],[3,'working']],[[6],[[7],[3,'plan']],[3,'progress']],[[2,'||'],[[6],[[7],[3,'plan']],[3,'error']],[[6],[[7],[3,'plan']],[3,'detail']]]]])
Z([3,'bar source-note'])
Z(z[209])
Z([a,[[2,'?:'],[[6],[[7],[3,'plan']],[3,'model']],[1,'本机 Qwen 建议'],[1,'本地排版 · 不上传']]])
Z([[6],[[7],[3,'plan']],[3,'error']])
Z([3,'retryPlan'])
Z(z[42])
Z([3,'重新试排'])
Z([[6],[[7],[3,'plan']],[3,'local']])
Z([3,'advisePlan'])
Z(z[42])
Z(z[86])
Z([3,'本机模型建议'])
Z([[7],[3,'reviewing']])
Z([3,'panel proofs entrance'])
Z(z[208])
Z(z[7])
Z([a,[3,'此前 '],[[6],[[7],[3,'versions']],[3,'length']],[3,' 步']])
Z(z[209])
Z([3,'本次编辑 · 恢复后可撤销'])
Z(z[340])
Z(z[118])
Z(z[235])
Z([[7],[3,'versions']])
Z([3,'index'])
Z([3,'chooseVersion'])
Z([a,[3,'version '],[[2,'?:'],[[2,'==='],[[7],[3,'version']],[[7],[3,'index']]],[1,'focus-layer'],[1,'']]])
Z([[7],[3,'index']])
Z([[6],[[7],[3,'item']],[3,'thumbnail']])
Z([3,'step-thumb'])
Z([3,'aspectFit'])
Z(z[406])
Z([a,[[2,'+'],[[7],[3,'index']],[1,1]],[3,' 步前　'],z[221][1]])
Z(z[369])
Z([a,[[6],[[7],[3,'item']],[3,'change']]])
Z(z[392])
Z([3,'bar picks'])
Z([[7],[3,'picks']])
Z([3,'draw'])
Z([3,'selectPick'])
Z([a,[3,'flex candidate '],[[2,'?:'],[[2,'==='],[[7],[3,'pickIndex']],[[7],[3,'index']]],[1,'best'],[1,'']]])
Z(z[405])
Z([3,'proof'])
Z([a,[3,'proof-'],z[405]])
Z([a,z[21][1],[[2,'/'],[[2,'*'],[[2,'?:'],[[7],[3,'small']],[1,68],[1,88]],[1,1080]],[[6],[[7],[3,'format']],[3,'height']]],z[2][5]])
Z(z[29])
Z([3,'rank'])
Z([a,[[6],[[7],[3,'item']],[3,'reason']]])
Z(z[208])
Z([3,'showScore'])
Z(z[42])
Z([3,'查看评分依据'])
Z([3,'openPlan'])
Z(z[42])
Z([3,'优化本稿'])
Z([3,'footer row'])
Z(z[50])
Z([3,'save'])
Z([3,'save audit-target'])
Z([3,'act-save'])
Z([3,'/icons/save.svg'])
Z([3,'存草稿'])
Z([[2,'||'],[[2,'||'],[[2,'||'],[[2,'==='],[[7],[3,'tab']],[1,'copy']],[[2,'==='],[[7],[3,'tab']],[1,'layout']]],[[2,'==='],[[7],[3,'tab']],[1,'layers']]],[[2,'==='],[[7],[3,'tab']],[1,'size']]])
Z(z[430])
Z([3,'flex secondary audit-target'])
Z([3,'act-plan'])
Z(z[138])
Z([3,'优化排版'])
Z(z[416])
Z([3,'flex secondary'])
Z([3,'/icons/draw.svg'])
Z([3,'换个排法'])
Z([3,'exportImage'])
Z([3,'flex primary audit-target'])
Z([3,'act-export'])
Z([3,'/icons/export.svg'])
Z([3,'导出'])
Z(z[338])
Z([3,'closeCompare'])
Z(z[447])
Z(z[97])
Z([3,'applyPlan'])
Z([3,'flex primary'])
Z([[2,'||'],[[2,'!'],[[6],[[7],[3,'plan']],[3,'ready']]],[[7],[3,'original']]])
Z([3,'应用到画布'])
Z([[2,'?:'],[[7],[3,'reviewing']],[1,'closeReview'],[1,'closeCompare']])
Z(z[447])
Z(z[97])
Z([[2,'?:'],[[7],[3,'reviewing']],[1,'restoreVersion'],[1,'applyPick']])
Z(z[460])
Z([a,[[2,'?:'],[[7],[3,'reviewing']],[1,'恢复此版'],[1,'采用这稿']]])
Z([[7],[3,'output']])
Z([3,'delivery entrance'])
Z([a,z[2][1],z[2][2],[3,'px;padding-bottom:'],[[2,'+'],[[7],[3,'inset']],[1,14]],z[2][5]])
Z(z[164])
Z([a,[3,'height:'],z[2][4],z[2][5]])
Z([3,'关闭'])
Z([3,'closeExport'])
Z(z[5])
Z([3,'/icons/close.svg'])
Z(z[7])
Z([a,[[2,'?:'],[[7],[3,'exported']],[[2,'?:'],[[7],[3,'browser']],[1,'已发起下载'],[1,'已保存到相册']],[1,'导出预览']]])
Z(z[89])
Z([3,'result'])
Z(z[408])
Z(z[118])
Z(z[469])
Z([3,'summary'])
Z([a,[[2,'||'],[[7],[3,'albumError']],[[2,'+'],[[2,'+'],[[2,'+'],[[2,'+'],[1,'免费 PNG · '],[[2,'*'],[1,1080],[[7],[3,'scale']]]],[1,' × ']],[[2,'*'],[[6],[[7],[3,'format']],[3,'height']],[[7],[3,'scale']]]],[1,' px']]]])
Z([3,'changeScale'])
Z(z[42])
Z([[2,'||'],[[7],[3,'busy']],[[7],[3,'saving']]])
Z([a,[[2,'?:'],[[7],[3,'busy']],[1,'生成中…'],[[2,'?:'],[[2,'==='],[[7],[3,'scale']],[1,2]],[1,'切换原尺寸'],[1,'切换 2× 高清']]]])
Z(z[164])
Z(z[475])
Z(z[447])
Z([[2,'||'],[[7],[3,'saving']],[[7],[3,'busy']]])
Z([3,'继续编辑'])
Z([[2,'?:'],[[7],[3,'exported']],[1,'back'],[1,'saveAlbum']])
Z(z[460])
Z(z[494])
Z([a,[[2,'?:'],[[7],[3,'exported']],[1,'返回首页'],[[2,'?:'],[[7],[3,'saving']],[1,'保存中…'],[[2,'?:'],[[7],[3,'browser']],[1,'下载 PNG'],[1,'保存到相册']]]]])
Z([3,'analysis'])
Z(z[500])
Z(z[29])
Z([[7],[3,'ai']])
Z([a,[3,'delivery assistant entrance '],[[2,'?:'],[[7],[3,'small']],[1,'compact'],[1,'']]])
Z([a,z[2][1],z[2][2],z[471][3],z[471][4],z[2][5]])
Z(z[164])
Z([a,z[473][1],z[2][4],z[2][5]])
Z([3,'关闭助手'])
Z([3,'closeAI'])
Z(z[5])
Z([[6],[[7],[3,'ai']],[3,'sending']])
Z(z[6])
Z(z[7])
Z([a,[[6],[[7],[3,'ai']],[3,'title']]])
Z([[6],[[7],[3,'ai']],[3,'sample']])
Z([3,'tryout'])
Z([3,'放大试稿'])
Z([3,'zoomProposal'])
Z([3,'aiPoster'])
Z([a,z[473][1],[[6],[[7],[3,'ai']],[3,'proofHeight']],[3,'px;width:'],[[6],[[7],[3,'ai']],[3,'proofWidth']],z[2][5]])
Z(z[29])
Z(z[517])
Z(z[518])
Z([3,'zoom square'])
Z(z[91])
Z([3,'ai-scroll'])
Z(z[118])
Z([[2,'!'],[[6],[[7],[3,'ai']],[3,'sample']]])
Z([3,'ai-image'])
Z(z[408])
Z([[2,'||'],[[6],[[7],[3,'ai']],[3,'result']],[[6],[[7],[3,'ai']],[3,'path']]])
Z([[6],[[7],[3,'ai']],[3,'busy']])
Z([3,'ai-progress row'])
Z(z[46])
Z([a,[[6],[[7],[3,'ai']],[3,'progress']]])
Z([[2,'||'],[[6],[[7],[3,'ai']],[3,'sampleError']],[[6],[[7],[3,'ai']],[3,'error']]])
Z([3,'ai-error'])
Z([a,[[2,'||'],[[6],[[7],[3,'ai']],[3,'sampleError']],[[6],[[7],[3,'ai']],[3,'error']]]])
Z([[2,'&&'],[[2,'==='],[[6],[[7],[3,'ai']],[3,'mode']],[1,'generate']],[[2,'!'],[[6],[[7],[3,'ai']],[3,'result']]]])
Z(z[208])
Z(z[7])
Z([3,'底图提示词'])
Z([3,'copyPrompt'])
Z(z[42])
Z([3,'复制'])
Z([3,'editPrompt'])
Z([3,'prompt'])
Z(z[532])
Z([3,'2000'])
Z([[6],[[7],[3,'ai']],[3,'prompt']])
Z([[6],[[7],[3,'ai']],[3,'policy']])
Z([3,'info'])
Z([a,[[6],[[6],[[7],[3,'ai']],[3,'policy']],[3,'host']],[3,' · '],[[6],[[6],[[7],[3,'ai']],[3,'policy']],[3,'model']]])
Z([a,[[6],[[7],[3,'ai']],[3,'fee']],[3,'，确认后才会发送底图与提示词。']])
Z([[2,'&&'],[[6],[[7],[3,'ai']],[3,'available']],[[2,'!'],[[6],[[7],[3,'ai']],[3,'busy']]]])
Z(z[208])
Z(z[209])
Z([a,[[2,'?:'],[[6],[[7],[3,'ai']],[3,'local']],[1,'工作台 127.0.0.1:8778'],[1,'创作服务']]])
Z([3,'checkPolicy'])
Z(z[42])
Z([3,'重新检查'])
Z([[6],[[7],[3,'ai']],[3,'result']])
Z(z[552])
Z([3,'应用后将替换底图并居中裁切，文字仍可编辑。'])
Z([[2,'&&'],[[2,'==='],[[6],[[7],[3,'ai']],[3,'mode']],[1,'caption']],[[6],[[7],[3,'ai']],[3,'options']]])
Z(z[552])
Z(z[42])
Z([a,[[6],[[7],[3,'ai']],[3,'source']]])
Z([a,[3,'　'],[[6],[[7],[3,'ai']],[3,'summary']]])
Z([[6],[[7],[3,'ai']],[3,'options']])
Z(z[402])
Z([3,'chooseOption'])
Z([a,[3,'ai-option '],[[2,'?:'],[[2,'==='],[[6],[[7],[3,'ai']],[3,'mode']],[1,'palette']],[1,'palette-row'],[1,'']],z[0][3],[[2,'?:'],[[2,'==='],[[7],[3,'index']],[[6],[[7],[3,'ai']],[3,'index']]],[1,'highlight'],[1,'']]])
Z(z[405])
Z([3,'option-title'])
Z([a,[[6],[[7],[3,'item']],[3,'zh']]])
Z([3,'option-en'])
Z([a,[[6],[[7],[3,'item']],[3,'en']]])
Z([3,'option-detail'])
Z([a,[[6],[[7],[3,'item']],[3,'lineZh']]])
Z(z[552])
Z([3,'采用后可继续改字，锁定文字保持不变。'])
Z(z[570])
Z([[6],[[7],[3,'ai']],[3,'ref']])
Z(z[552])
Z([a,[3,'匹配到 '],[[6],[[7],[3,'ai']],[3,'style']],z[553][2],[[6],[[7],[3,'ai']],[3,'layout']]])
Z([3,'沿用你的底图，参考图仅用于提取风格和文字。'])
Z(z[552])
Z([a,[[2,'?:'],[[6],[[7],[3,'doc']],[3,'ink']],[1,'保留手选字色。可在文案中选「原」恢复自动字色。'],[1,'底色 · 字色 · 强调色，字色随背景明暗微调。']]])
Z(z[570])
Z(z[402])
Z(z[572])
Z([a,z[573][1],z[573][2],z[0][3],z[573][4]])
Z(z[405])
Z(z[208])
Z(z[575])
Z([a,z[110][1]])
Z(z[209])
Z([a,[[6],[[7],[3,'item']],[3,'paper']]])
Z([3,'colors row'])
Z([3,'color-band'])
Z([a,z[191][1],[[6],[[7],[3,'item']],[3,'paper']]])
Z(z[601])
Z([a,z[191][1],[[6],[[7],[3,'item']],[3,'ink']]])
Z(z[601])
Z([a,z[191][1],[[6],[[7],[3,'item']],[3,'accent']]])
Z(z[584])
Z([[2,'&&'],[[6],[[7],[3,'ai']],[3,'available']],[[2,'!'],[[6],[[7],[3,'ai']],[3,'lines']]]])
Z([3,'readLines'])
Z([3,'secondary scan'])
Z(z[532])
Z([a,[[2,'?:'],[[6],[[7],[3,'ai']],[3,'local']],[1,'本机识别文字位置'],[1,'识别文字位置']]])
Z([[2,'!'],[[6],[[7],[3,'ai']],[3,'available']]])
Z(z[552])
Z([3,'识别文字位置需连接创作服务。'])
Z([[6],[[7],[3,'ai']],[3,'lines']])
Z(z[552])
Z([a,[3,'将导入 '],[[6],[[6],[[7],[3,'ai']],[3,'lines']],[3,'length']],z[126][2],[[6],[[7],[3,'ai']],[3,'total']],[3,' 行，隐藏未锁定的模板文字。请核对识别内容，应用后可逐行编辑。']])
Z(z[616])
Z(z[402])
Z([3,'scan-line'])
Z([a,[[6],[[7],[3,'item']],[3,'text']]])
Z([[2,'>'],[1,0.8],[[6],[[7],[3,'item']],[3,'confidence']]])
Z(z[282])
Z([3,'　待核对'])
Z([3,'row ai-actions'])
Z(z[539])
Z([3,'importResult'])
Z([3,'secondary flex'])
Z(z[532])
Z([3,'导入图片'])
Z(z[310])
Z([3,'primary flex'])
Z([[2,'||'],[[6],[[7],[3,'ai']],[3,'busy']],[[2,'!'],[[6],[[7],[3,'ai']],[3,'policy']]]])
Z([3,'生成底图'])
Z(z[584])
Z([3,'applyAI'])
Z(z[629])
Z(z[304])
Z(z[532])
Z([3,'只用配色'])
Z(z[515])
Z([3,'releaseProposal'])
Z(z[643])
Z([3,'holdProposal'])
Z([3,'secondary flex compare-btn'])
Z([a,[[2,'?:'],[[6],[[7],[3,'ai']],[3,'original']],[1,'原稿'],[1,'按住看原稿']]])
Z(z[509])
Z(z[629])
Z(z[97])
Z(z[637])
Z(z[633])
Z([[2,'||'],[[2,'||'],[[2,'||'],[[6],[[7],[3,'ai']],[3,'busy']],[[6],[[7],[3,'ai']],[3,'original']]],[[6],[[7],[3,'ai']],[3,'sampleError']]],[[2,'&&'],[[2,'!'],[[6],[[7],[3,'ai']],[3,'options']]],[[2,'!'],[[6],[[7],[3,'ai']],[3,'result']]]]])
Z([a,[[2,'?:'],[[6],[[7],[3,'ai']],[3,'result']],[1,'应用底图'],[[2,'?:'],[[6],[[7],[3,'ai']],[3,'lines']],[1,'导入文字与风格'],[[2,'?:'],[[6],[[7],[3,'ai']],[3,'ref']],[1,'应用风格'],[[2,'?:'],[[2,'==='],[[6],[[7],[3,'ai']],[3,'mode']],[1,'palette']],[1,'应用配色'],[1,'采用文案']]]]]])
Z([[7],[3,'audit']])
Z(z[470])
Z([a,z[2][1],z[2][2],z[471][3],z[471][4],z[2][5]])
Z(z[164])
Z([a,z[473][1],z[2][4],z[2][5]])
Z([3,'关闭状态审查'])
Z([3,'closeAudit'])
Z(z[5])
Z(z[6])
Z(z[7])
Z([3,'界面状态审查'])
Z(z[340])
Z(z[118])
Z(z[235])
Z([[6],[[7],[3,'audit']],[3,'entries']])
Z([3,'key'])
Z([3,'pickAudit'])
Z([[2,'?:'],[[2,'==='],[[6],[[7],[3,'audit']],[3,'index']],[[7],[3,'index']]],[1,'focus-layer'],[1,'']])
Z(z[405])
Z([a,[[6],[[7],[3,'item']],[3,'action']]])
Z(z[552])
Z([a,[3,'打开时的控件 · '],[[6],[[6],[[6],[[7],[3,'audit']],[3,'entries']],[[6],[[7],[3,'audit']],[3,'index']]],[3,'status']]])
Z(z[526])
Z([1,0])
Z(z[118])
Z([[6],[[7],[3,'audit']],[3,'blocks']])
Z([3,'title'])
Z([3,'audit-block'])
Z(z[575])
Z([a,[[6],[[7],[3,'item']],[3,'title']]])
Z([[6],[[7],[3,'item']],[3,'text']])
Z(z[552])
Z([a,z[622][1]])
Z(z[164])
Z([[6],[[7],[3,'item']],[3,'rows']])
Z(z[133])
Z(z[621])
Z([3,'cell'])
Z([[7],[3,'row']])
Z(z[402])
Z([[2,'?:'],[[2,'==='],[[7],[3,'index']],[1,0]],[1,'link'],[1,'option-detail']])
Z([a,[[6],[[6],[[7],[3,'item']],[3,'headers']],[[7],[3,'index']]],z[553][2],[[7],[3,'cell']]])
Z([[7],[3,'tools']])
Z([3,'delivery entrance extras'])
Z([a,z[2][1],z[2][2],z[471][3],z[471][4],z[2][5]])
Z(z[208])
Z([a,z[473][1],z[2][4],z[2][5]])
Z([3,'closeTools'])
Z(z[42])
Z([3,'返回编辑'])
Z(z[7])
Z([3,'作品工具'])
Z([3,'auditTools'])
Z(z[42])
Z([[7],[3,'working']])
Z([3,'状态审查'])
Z([3,'tool-feed'])
Z(z[118])
Z(z[208])
Z(z[7])
Z([3,'系列画幅'])
Z([3,'resizeCopies'])
Z(z[42])
Z([a,[[2,'?:'],[[7],[3,'working']],[1,'正在排版…'],[1,'预览四种尺寸']]])
Z(z[209])
Z([3,'逐张复核文字与裁切，存为独立草稿。原稿保留。'])
Z([3,'formats'])
Z([[7],[3,'outputs']])
Z(z[106])
Z([3,'output-card'])
Z(z[406])
Z(z[408])
Z(z[406])
Z([a,[[6],[[7],[3,'item']],[3,'error']]])
Z([a,z[161][1],z[553][2],z[221][1]])
Z([3,'saveCopy'])
Z(z[42])
Z(z[405])
Z([[2,'||'],[[2,'!'],[[6],[[7],[3,'item']],[3,'thumbnail']]],[[6],[[7],[3,'item']],[3,'saved']]])
Z([a,[[2,'?:'],[[6],[[7],[3,'item']],[3,'saved']],[1,'已存草稿'],[1,'存为副本']]])
Z(z[208])
Z(z[7])
Z([3,'品牌预设'])
Z([3,'saveKit'])
Z(z[42])
Z([3,'记住当前搭配'])
Z(z[209])
Z([3,'沿用字体搭配、配色、栏题和右上角标志'])
Z(z[208])
Z([3,'setLogo'])
Z(z[42])
Z([a,[[2,'?:'],[[6],[[7],[3,'doc']],[3,'logo']],[1,'更换标志'],[1,'添加标志']]])
Z([[6],[[7],[3,'doc']],[3,'logo']])
Z([3,'removeLogo'])
Z([3,'移除'])
Z([[7],[3,'kit']])
Z([3,'useKit'])
Z(z[42])
Z([3,'套用预设'])
Z(z[208])
Z(z[7])
Z([3,'版本对比'])
Z(z[209])
Z([3,'点选两份已存草稿'])
Z([[2,'!'],[[6],[[7],[3,'snapshots']],[3,'length']]])
Z(z[209])
Z([3,'回到编辑页，点「存草稿」收藏当前版本。'])
Z(z[721])
Z([[7],[3,'pair']])
Z(z[106])
Z(z[724])
Z(z[408])
Z(z[406])
Z(z[369])
Z([a,z[110][1]])
Z([3,'restoreSnapshot'])
Z(z[42])
Z([[6],[[7],[3,'item']],[3,'index']])
Z([3,'恢复此稿'])
Z([[7],[3,'snapshots']])
Z(z[106])
Z([3,'chooseSnapshot'])
Z([3,'bar snap'])
Z(z[405])
Z(z[408])
Z(z[406])
Z([3,'truncate flex'])
Z([a,z[110][1]])
Z(z[209])
Z([a,z[221][1],z[553][2],[[6],[[7],[3,'item']],[3,'date']]])
Z([3,'counts muted'])
Z([a,[[7],[3,'counts']]])
})(__WXML_GLOBAL__.ops_cached.$gwx_1);return __WXML_GLOBAL__.ops_cached.$gwx_1
}
function gz$gwx_2(){
if( __WXML_GLOBAL__.ops_cached.$gwx_2)return __WXML_GLOBAL__.ops_cached.$gwx_2
__WXML_GLOBAL__.ops_cached.$gwx_2=[];
(function(z){var a=11;function Z(ops){z.push(ops)}
Z([3,'home'])
Z([3,'mast row'])
Z([a,[3,'height:'],[[7],[3,'nav']],[3,'px;padding-top:'],[[7],[3,'top']],[3,'px']])
Z([3,'logo'])
Z([3,'ARTNOW'])
Z([3,'dot'])
Z([3,'openShelf'])
Z([3,'folder'])
Z([3,'/icons/folder.svg'])
Z([3,'草稿箱'])
Z([3,'feed'])
Z([1,true])
Z(z[11])
Z([1,false])
Z([3,'content'])
Z([a,[3,'padding-bottom:'],[[2,'+'],[[7],[3,'inset']],[1,22]],z[2][5]])
Z([3,'actions row'])
Z([3,'photo'])
Z([3,'primary flex'])
Z([3,'white'])
Z([3,'/icons/photo.svg'])
Z([3,'照片起稿'])
Z([3,'launch'])
Z([3,'flex secondary'])
Z([3,'text'])
Z([3,'文字起稿'])
Z([3,'reference'])
Z(z[23])
Z([3,'参考图转稿'])
Z([3,'bar section'])
Z([3,'heading'])
Z([3,'一张照片，几种讲法'])
Z(z[22])
Z([3,'link'])
Z([3,'blank'])
Z([3,'空白起稿'])
Z([3,'stories'])
Z(z[11])
Z([3,'story-row'])
Z([[7],[3,'examples']])
Z([3,'id'])
Z([3,'story'])
Z(z[22])
Z([[6],[[7],[3,'item']],[3,'id']])
Z([3,'aspectFit'])
Z([a,[3,'/assets/case-'],[[2,'?:'],[[2,'==='],[[7],[3,'original']],[[6],[[7],[3,'item']],[3,'id']]],[[6],[[7],[3,'item']],[3,'photo']],[[2,'+'],[[6],[[7],[3,'item']],[3,'id']],[1,'-cover']]],[3,'.jpg']])
Z([3,'bar'])
Z([a,[[6],[[7],[3,'item']],[3,'name']]])
Z([3,'reveal'])
Z(z[33])
Z(z[43])
Z([a,[[2,'?:'],[[2,'==='],[[7],[3,'original']],[[6],[[7],[3,'item']],[3,'id']]],[1,'看成稿'],[1,'看原图']]])
Z(z[22])
Z([3,'secondary'])
Z(z[43])
Z([3,'免费试这稿'])
Z([3,'slide'])
Z(z[11])
Z([3,'hero'])
Z([3,'320'])
Z([a,z[2][1],[[7],[3,'heroHeight']],z[2][5]])
Z([[7],[3,'features']])
Z(z[40])
Z([a,[3,'打开'],[[6],[[7],[3,'item']],[3,'title']],[3,'模板']])
Z(z[22])
Z([3,'cover'])
Z(z[43])
Z([3,'art'])
Z([3,'aspectFill'])
Z([a,[3,'/assets/'],z[43],z[45][3]])
Z([3,'shade'])
Z([3,'folio'])
Z([a,[3,'专题模板　/　0'],[[2,'+'],[[7],[3,'index']],[1,1]]])
Z([3,'title'])
Z([3,'title-cn'])
Z([a,[[6],[[7],[3,'item']],[3,'title']]])
Z([3,'title-en'])
Z([a,[[6],[[7],[3,'item']],[3,'english']]])
Z([3,'use'])
Z([3,'用此模板'])
Z([3,'/icons/arrow.svg'])
Z([3,'pages row'])
Z(z[61])
Z(z[40])
Z([a,[3,'dash '],[[2,'?:'],[[2,'==='],[[7],[3,'slide']],[[7],[3,'index']]],[1,'current'],[1,'']]])
Z([[6],[[7],[3,'entries']],[3,'length']])
Z(z[22])
Z([3,'resume'])
Z([[6],[[6],[[7],[3,'entries']],[1,0]],[3,'id']])
Z([3,'missingThumbnail'])
Z([3,'mini'])
Z(z[88])
Z([[2,'||'],[[6],[[6],[[7],[3,'entries']],[1,0]],[3,'thumbnail']],[[2,'+'],[[2,'+'],[1,'/assets/'],[[6],[[6],[[7],[3,'entries']],[1,0]],[3,'style']]],[1,'-preview.jpg']]])
Z([3,'flex truncate'])
Z([a,[3,'继续编辑　'],[[6],[[6],[[7],[3,'entries']],[1,0]],[3,'name']]])
Z([3,'/icons/right.svg'])
Z(z[29])
Z([3,'row'])
Z(z[30])
Z([3,'风格图鉴'])
Z([3,'total'])
Z([a,[[6],[[7],[3,'visible']],[3,'length']]])
Z([3,'showLiked'])
Z([a,[3,'favorites '],[[2,'?:'],[[7],[3,'likedOnly']],[1,'link'],[1,'']]])
Z([a,[3,'/icons/'],[[2,'?:'],[[7],[3,'likedOnly']],[1,'liked'],[1,'heart']],[3,'.svg']])
Z([a,[[2,'?:'],[[7],[3,'likedOnly']],[1,'查看全部'],[1,'我的收藏']]])
Z([3,'filters bar'])
Z([[7],[3,'groups']])
Z(z[73])
Z([3,'filter'])
Z([[2,'?:'],[[2,'&&'],[[2,'!'],[[7],[3,'likedOnly']]],[[2,'==='],[[7],[3,'category']],[[7],[3,'index']]]],[1,'selected'],[1,'']])
Z([[7],[3,'index']])
Z([a,z[75][1]])
Z([[2,'!'],[[6],[[7],[3,'visible']],[3,'length']]])
Z([3,'empty'])
Z([3,'轻点海报旁的爱心，就能在这里找到喜欢的风格。'])
Z(z[102])
Z(z[33])
Z([3,'浏览风格'])
Z([3,'grid'])
Z([[7],[3,'visible']])
Z(z[40])
Z([3,'card'])
Z([a,[3,'使用'],[[6],[[7],[3,'item']],[3,'name']]])
Z(z[22])
Z([3,'preview'])
Z(z[43])
Z([3,'plate'])
Z(z[68])
Z([a,z[69][1],z[43],[3,'-preview.jpg']])
Z(z[46])
Z(z[22])
Z([3,'flex label'])
Z(z[43])
Z([a,[[6],[[7],[3,'item']],[3,'label']]])
Z([a,[[2,'?:'],[[6],[[7],[3,'item']],[3,'liked']],[1,'取消收藏'],[1,'收藏']],[[6],[[7],[3,'item']],[3,'label']]])
Z([3,'like'])
Z([3,'heart'])
Z(z[43])
Z([a,z[104][1],[[2,'?:'],[[6],[[7],[3,'item']],[3,'liked']],[1,'liked'],[1,'heart']],z[104][3]])
Z([[7],[3,'shelf']])
Z([3,'shelf entrance'])
Z([a,[3,'padding-top:'],z[2][4],z[2][5]])
Z(z[97])
Z([a,z[2][1],z[2][2],z[2][5]])
Z([3,'返回首页'])
Z([3,'closeShelf'])
Z([3,'back'])
Z([3,'/icons/back.svg'])
Z([3,'shelf-name'])
Z([3,'本机草稿'])
Z(z[85])
Z([3,'search row'])
Z([3,'/icons/find.svg'])
Z([3,'search'])
Z([3,'flex'])
Z(z[154])
Z([3,'搜索名称、风格或日期'])
Z([[7],[3,'query']])
Z(z[10])
Z(z[11])
Z(z[14])
Z([a,z[15][1],[[2,'+'],[[7],[3,'inset']],[1,20]],z[2][5]])
Z([[2,'!'],[[6],[[7],[3,'list']],[3,'length']]])
Z(z[114])
Z([a,[[2,'?:'],[[6],[[7],[3,'entries']],[3,'length']],[1,'没找到匹配的草稿'],[1,'还没有草稿，选一张照片或模板开始创作。']]])
Z([[2,'!'],[[6],[[7],[3,'entries']],[3,'length']]])
Z(z[146])
Z(z[33])
Z([3,'去创作'])
Z([[7],[3,'list']])
Z(z[40])
Z([3,'bar entry'])
Z(z[22])
Z([3,'flex draft'])
Z(z[43])
Z(z[89])
Z([3,'thumb'])
Z(z[43])
Z([[2,'||'],[[6],[[7],[3,'item']],[3,'thumbnail']],[[2,'+'],[[2,'+'],[1,'/assets/'],[[6],[[7],[3,'item']],[3,'style']]],[1,'-preview.jpg']]])
Z(z[155])
Z([3,'truncate'])
Z([a,z[47][1]])
Z([3,'muted'])
Z([a,z[134][1],[3,' · '],[[2,'?:'],[[6],[[7],[3,'item']],[3,'auto']],[1,'自动暂存'],[1,'已保存']]])
Z(z[183])
Z([a,[[6],[[7],[3,'item']],[3,'date']]])
Z([a,[3,'删除'],z[123][2]])
Z([3,'deleteDraft'])
Z(z[147])
Z(z[43])
Z([3,'/icons/trash.svg'])
Z(z[85])
Z([3,'muted local'])
Z([3,'仅保存在本机，清理微信数据可能移除草稿。'])
})(__WXML_GLOBAL__.ops_cached.$gwx_2);return __WXML_GLOBAL__.ops_cached.$gwx_2
}
__WXML_GLOBAL__.ops_set.$gwx=z;
__WXML_GLOBAL__.ops_init.$gwx=true;
var nv_require=function(){var nnm={};var nom={};return function(n){if(n[0]==='p'&&n[1]==='_'&&f_[n.slice(2)])return f_[n.slice(2)];return function(){if(!nnm[n]) return undefined;try{if(!nom[n])nom[n]=nnm[n]();return nom[n];}catch(e){e.message=e.message.replace(/nv_/g,'');var tmp = e.stack.substring(0,e.stack.lastIndexOf(n));e.stack = tmp.substring(0,tmp.lastIndexOf('\n'));e.stack = e.stack.replace(/\snv_/g,' ');e.stack = $gstack(e.stack);e.stack += '\n    at ' + n.substring(2);console.error(e);}
}}}()
var x=['./pages/editor/index.wxml','./pages/home/index.wxml'];d_[x[0]]={}
var m0=function(e,s,r,gg){
var z=gz$gwx_1()
var cF=_n('view')
_rz(z,cF,'class',0,e,s,gg)
var cI=_mz(z,'view',['class',1,'style',1],[],e,s,gg)
var aL=_mz(z,'button',['ariaLabel',3,'bindtap',1,'class',2],[],e,s,gg)
var tM=_n('image')
_rz(z,tM,'src',6,e,s,gg)
_(aL,tM)
_(cI,aL)
var eN=_n('view')
_rz(z,eN,'class',7,e,s,gg)
var bO=_oz(z,8,e,s,gg)
_(eN,bO)
_(cI,eN)
var oJ=_v()
_(cI,oJ)
if(_oz(z,9,e,s,gg)){oJ.wxVkey=1
var oP=_mz(z,'button',['bindtap',10,'class',1],[],e,s,gg)
var xQ=_oz(z,12,e,s,gg)
_(oP,xQ)
_(oJ,oP)
}
var lK=_v()
_(cI,lK)
if(_oz(z,13,e,s,gg)){lK.wxVkey=1
var oR=_mz(z,'button',['bindtap',14,'class',1],[],e,s,gg)
var fS=_oz(z,16,e,s,gg)
_(oR,fS)
_(lK,oR)
}
var cT=_n('text')
_rz(z,cT,'class',17,e,s,gg)
var hU=_oz(z,18,e,s,gg)
_(cT,hU)
_(cI,cT)
oJ.wxXCkey=1
lK.wxXCkey=1
_(cF,cI)
var oV=_n('view')
_rz(z,oV,'class',19,e,s,gg)
var lY=_mz(z,'view',['class',20,'style',1],[],e,s,gg)
var t1=_mz(z,'canvas',['ariaLabel',22,'bindtouchcancel',1,'bindtouchend',2,'bindtouchmove',3,'bindtouchstart',4,'id',5,'style',6,'type',7],[],e,s,gg)
_(lY,t1)
var aZ=_v()
_(lY,aZ)
if(_oz(z,30,e,s,gg)){aZ.wxVkey=1
var e2=_v()
_(aZ,e2)
if(_oz(z,31,e,s,gg)){e2.wxVkey=1
var x5=_mz(z,'view',['class',32,'style',1],[],e,s,gg)
_(e2,x5)
}
var b3=_v()
_(aZ,b3)
if(_oz(z,34,e,s,gg)){b3.wxVkey=1
var o6=_n('view')
_rz(z,o6,'class',35,e,s,gg)
_(b3,o6)
}
var o4=_v()
_(aZ,o4)
if(_oz(z,36,e,s,gg)){o4.wxVkey=1
var f7=_n('view')
_rz(z,f7,'class',37,e,s,gg)
_(o4,f7)
}
e2.wxXCkey=1
b3.wxXCkey=1
o4.wxXCkey=1
}
aZ.wxXCkey=1
_(oV,lY)
var cW=_v()
_(oV,cW)
if(_oz(z,38,e,s,gg)){cW.wxVkey=1
var c8=_n('view')
_rz(z,c8,'class',39,e,s,gg)
var h9=_oz(z,40,e,s,gg)
_(c8,h9)
var o0=_mz(z,'button',['bindtap',41,'class',1],[],e,s,gg)
var cAB=_oz(z,43,e,s,gg)
_(o0,cAB)
_(c8,o0)
_(cW,c8)
}
var oX=_v()
_(oV,oX)
if(_oz(z,44,e,s,gg)){oX.wxVkey=1
var oBB=_n('view')
_rz(z,oBB,'class',45,e,s,gg)
var lCB=_n('view')
_rz(z,lCB,'class',46,e,s,gg)
_(oBB,lCB)
var aDB=_oz(z,47,e,s,gg)
_(oBB,aDB)
_(oX,oBB)
}
cW.wxXCkey=1
oX.wxXCkey=1
_(cF,oV)
var hG=_v()
_(cF,hG)
if(_oz(z,48,e,s,gg)){hG.wxVkey=1
var tEB=_n('view')
_rz(z,tEB,'class',49,e,s,gg)
var eFB=_v()
_(tEB,eFB)
if(_oz(z,50,e,s,gg)){eFB.wxVkey=1
var hMB=_n('view')
_rz(z,hMB,'class',51,e,s,gg)
var oNB=_oz(z,52,e,s,gg)
_(hMB,oNB)
var cOB=_n('text')
_rz(z,cOB,'class',53,e,s,gg)
var oPB=_oz(z,54,e,s,gg)
_(cOB,oPB)
_(hMB,cOB)
_(eFB,hMB)
}
var bGB=_v()
_(tEB,bGB)
if(_oz(z,55,e,s,gg)){bGB.wxVkey=1
var lQB=_mz(z,'button',['ariaLabel',56,'bindtap',1,'class',2],[],e,s,gg)
var aRB=_oz(z,59,e,s,gg)
_(lQB,aRB)
_(bGB,lQB)
}
var oHB=_v()
_(tEB,oHB)
if(_oz(z,60,e,s,gg)){oHB.wxVkey=1
var tSB=_mz(z,'button',['ariaLabel',61,'bindtap',1,'class',2],[],e,s,gg)
var eTB=_n('image')
_rz(z,eTB,'src',64,e,s,gg)
_(tSB,eTB)
_(oHB,tSB)
}
var xIB=_v()
_(tEB,xIB)
if(_oz(z,65,e,s,gg)){xIB.wxVkey=1
var bUB=_mz(z,'button',['ariaLabel',66,'bindtap',1,'class',2,'disabled',3,'id',4],[],e,s,gg)
var oVB=_n('image')
_rz(z,oVB,'src',71,e,s,gg)
_(bUB,oVB)
_(xIB,bUB)
}
var oJB=_v()
_(tEB,oJB)
if(_oz(z,72,e,s,gg)){oJB.wxVkey=1
var xWB=_mz(z,'button',['ariaLabel',73,'bindtap',1,'class',2,'disabled',3],[],e,s,gg)
var oXB=_n('image')
_rz(z,oXB,'src',77,e,s,gg)
_(xWB,oXB)
_(oJB,xWB)
}
var fKB=_v()
_(tEB,fKB)
if(_oz(z,78,e,s,gg)){fKB.wxVkey=1
var fYB=_n('view')
_rz(z,fYB,'class',79,e,s,gg)
var cZB=_oz(z,80,e,s,gg)
_(fYB,cZB)
_(fKB,fYB)
}
var cLB=_v()
_(tEB,cLB)
if(_oz(z,81,e,s,gg)){cLB.wxVkey=1
var h1B=_mz(z,'button',['bindtouchcancel',82,'bindtouchend',1,'bindtouchstart',2,'class',3,'disabled',4],[],e,s,gg)
var o2B=_oz(z,87,e,s,gg)
_(h1B,o2B)
_(cLB,h1B)
}
var c3B=_mz(z,'button',['ariaLabel',88,'bindtap',1,'class',2],[],e,s,gg)
var o4B=_n('image')
_rz(z,o4B,'src',91,e,s,gg)
_(c3B,o4B)
_(tEB,c3B)
eFB.wxXCkey=1
bGB.wxXCkey=1
oHB.wxXCkey=1
xIB.wxXCkey=1
oJB.wxXCkey=1
fKB.wxXCkey=1
cLB.wxXCkey=1
_(hG,tEB)
}
var oH=_v()
_(cF,oH)
if(_oz(z,92,e,s,gg)){oH.wxVkey=1
var l5B=_mz(z,'view',['class',93,'style',1],[],e,s,gg)
var t7B=_n('view')
_rz(z,t7B,'class',95,e,s,gg)
var e8B=_n('button')
_rz(z,e8B,'bindtap',96,e,s,gg)
var b9B=_oz(z,97,e,s,gg)
_(e8B,b9B)
_(t7B,e8B)
var o0B=_n('text')
_rz(z,o0B,'class',98,e,s,gg)
var xAC=_oz(z,99,e,s,gg)
_(o0B,xAC)
_(t7B,o0B)
var oBC=_mz(z,'button',['bindtap',100,'class',1],[],e,s,gg)
var fCC=_oz(z,102,e,s,gg)
_(oBC,fCC)
_(t7B,oBC)
_(l5B,t7B)
var a6B=_v()
_(l5B,a6B)
if(_oz(z,103,e,s,gg)){a6B.wxVkey=1
var cDC=_n('view')
_rz(z,cDC,'class',104,e,s,gg)
var hEC=_v()
_(cDC,hEC)
var oFC=function(oHC,cGC,lIC,gg){
var tKC=_mz(z,'button',['bindtap',107,'class',1,'data-id',2],[],oHC,cGC,gg)
var eLC=_oz(z,110,oHC,cGC,gg)
_(tKC,eLC)
_(lIC,tKC)
return lIC
}
hEC.wxXCkey=2
_2z(z,105,oFC,e,s,gg,hEC,'item','index','id')
_(a6B,cDC)
}
else{a6B.wxVkey=2
var bMC=_n('view')
_rz(z,bMC,'class',111,e,s,gg)
var oNC=_oz(z,112,e,s,gg)
_(bMC,oNC)
_(a6B,bMC)
}
var xOC=_mz(z,'textarea',['adjustPosition',113,'bindinput',1,'bindkeyboardheightchange',2,'class',3,'data-id',4,'focus',5,'holdKeyboard',6,'maxlength',7,'placeholder',8,'value',9],[],e,s,gg)
_(l5B,xOC)
var oPC=_n('view')
_rz(z,oPC,'class',123,e,s,gg)
var fQC=_n('text')
_rz(z,fQC,'class',124,e,s,gg)
var cRC=_oz(z,125,e,s,gg)
_(fQC,cRC)
_(oPC,fQC)
var hSC=_n('text')
var oTC=_oz(z,126,e,s,gg)
_(hSC,oTC)
_(oPC,hSC)
_(l5B,oPC)
a6B.wxXCkey=1
_(oH,l5B)
}
else{oH.wxVkey=2
var cUC=_mz(z,'view',['class',127,'style',1],[],e,s,gg)
var oVC=_v()
_(cUC,oVC)
if(_oz(z,129,e,s,gg)){oVC.wxVkey=1
var lWC=_n('view')
_rz(z,lWC,'class',130,e,s,gg)
var tYC=_n('view')
_rz(z,tYC,'class',131,e,s,gg)
var eZC=_v()
_(tYC,eZC)
var b1C=function(x3C,o2C,o4C,gg){
var c6C=_mz(z,'button',['bindtap',134,'class',1,'data-id',2],[],x3C,o2C,gg)
var h7C=_v()
_(c6C,h7C)
if(_oz(z,137,x3C,o2C,gg)){h7C.wxVkey=1
var o8C=_n('image')
_rz(z,o8C,'src',138,x3C,o2C,gg)
_(h7C,o8C)
}
var c9C=_oz(z,139,x3C,o2C,gg)
_(c6C,c9C)
h7C.wxXCkey=1
_(o4C,c6C)
return o4C
}
eZC.wxXCkey=2
_2z(z,132,b1C,e,s,gg,eZC,'item','index','0')
_(lWC,tYC)
var aXC=_v()
_(lWC,aXC)
if(_oz(z,140,e,s,gg)){aXC.wxVkey=1
var o0C=_mz(z,'scroll-view',['class',141,'enhanced',1,'scrollIntoView',2,'scrollX',3,'showScrollbar',4],[],e,s,gg)
var lAD=_n('view')
_rz(z,lAD,'class',146,e,s,gg)
var aBD=_v()
_(lAD,aBD)
var tCD=function(bED,eDD,oFD,gg){
var oHD=_mz(z,'button',['ariaLabel',149,'bindtap',1,'class',2,'data-key',3,'data-value',4,'id',5],[],bED,eDD,gg)
var fID=_n('view')
_rz(z,fID,'class',155,bED,eDD,gg)
var hKD=_mz(z,'image',['mode',156,'src',1],[],bED,eDD,gg)
_(fID,hKD)
var cJD=_v()
_(fID,cJD)
if(_oz(z,158,bED,eDD,gg)){cJD.wxVkey=1
var oLD=_n('text')
_rz(z,oLD,'class',159,bED,eDD,gg)
var cMD=_oz(z,160,bED,eDD,gg)
_(oLD,cMD)
_(cJD,oLD)
}
cJD.wxXCkey=1
_(oHD,fID)
var oND=_n('text')
var lOD=_oz(z,161,bED,eDD,gg)
_(oND,lOD)
_(oHD,oND)
_(oFD,oHD)
return oFD
}
aBD.wxXCkey=2
_2z(z,147,tCD,e,s,gg,aBD,'item','index','id')
_(o0C,lAD)
_(aXC,o0C)
}
else if(_oz(z,162,e,s,gg)){aXC.wxVkey=2
var aPD=_n('view')
_rz(z,aPD,'class',163,e,s,gg)
var tQD=_n('view')
_rz(z,tQD,'class',164,e,s,gg)
var bSD=_mz(z,'button',['bindtap',165,'class',1],[],e,s,gg)
var oTD=_n('text')
_rz(z,oTD,'class',167,e,s,gg)
var xUD=_oz(z,168,e,s,gg)
_(oTD,xUD)
_(bSD,oTD)
var oVD=_n('text')
_rz(z,oVD,'class',169,e,s,gg)
var fWD=_oz(z,170,e,s,gg)
_(oVD,fWD)
_(bSD,oVD)
var cXD=_n('image')
_rz(z,cXD,'src',171,e,s,gg)
_(bSD,cXD)
_(tQD,bSD)
var eRD=_v()
_(tQD,eRD)
if(_oz(z,172,e,s,gg)){eRD.wxVkey=1
var hYD=_mz(z,'button',['bindtap',173,'class',1,'data-mode',2],[],e,s,gg)
var oZD=_oz(z,176,e,s,gg)
_(hYD,oZD)
_(eRD,hYD)
}
else if(_oz(z,177,e,s,gg)){eRD.wxVkey=2
var c1D=_mz(z,'button',['bindtap',178,'class',1],[],e,s,gg)
var o2D=_oz(z,180,e,s,gg)
_(c1D,o2D)
_(eRD,c1D)
}
eRD.wxXCkey=1
_(aPD,tQD)
var l3D=_n('view')
_rz(z,l3D,'class',181,e,s,gg)
var a4D=_n('text')
var t5D=_oz(z,182,e,s,gg)
_(a4D,t5D)
_(l3D,a4D)
var e6D=_v()
_(l3D,e6D)
var b7D=function(x9D,o8D,o0D,gg){
var cBE=_mz(z,'button',['ariaLabel',185,'bindtap',1,'class',2,'data-key',3,'data-value',4],[],x9D,o8D,gg)
var hCE=_mz(z,'view',['class',190,'style',1],[],x9D,o8D,gg)
var oDE=_oz(z,192,x9D,o8D,gg)
_(hCE,oDE)
_(cBE,hCE)
_(o0D,cBE)
return o0D
}
e6D.wxXCkey=2
_2z(z,183,b7D,e,s,gg,e6D,'item','index','*this')
_(aPD,l3D)
var cEE=_n('view')
_rz(z,cEE,'class',193,e,s,gg)
var oFE=_oz(z,194,e,s,gg)
_(cEE,oFE)
_(aPD,cEE)
_(aXC,aPD)
}
else if(_oz(z,195,e,s,gg)){aXC.wxVkey=3
var lGE=_n('view')
_rz(z,lGE,'class',196,e,s,gg)
var aHE=_n('view')
_rz(z,aHE,'class',197,e,s,gg)
var tIE=_v()
_(aHE,tIE)
var eJE=function(oLE,bKE,xME,gg){
var fOE=_mz(z,'button',['bindtap',200,'class',1,'data-key',2,'data-value',3],[],oLE,bKE,gg)
var cPE=_n('view')
_rz(z,cPE,'class',204,oLE,bKE,gg)
var hQE=_n('view')
_rz(z,hQE,'class',205,oLE,bKE,gg)
_(cPE,hQE)
var oRE=_n('view')
_rz(z,oRE,'class',206,oLE,bKE,gg)
_(cPE,oRE)
_(fOE,cPE)
var cSE=_oz(z,207,oLE,bKE,gg)
_(fOE,cSE)
_(xME,fOE)
return xME
}
tIE.wxXCkey=2
_2z(z,198,eJE,e,s,gg,tIE,'item','index','0')
_(lGE,aHE)
var oTE=_n('view')
_rz(z,oTE,'class',208,e,s,gg)
var lUE=_n('text')
_rz(z,lUE,'class',209,e,s,gg)
var aVE=_oz(z,210,e,s,gg)
_(lUE,aVE)
_(oTE,lUE)
_(lGE,oTE)
_(aXC,lGE)
}
else if(_oz(z,211,e,s,gg)){aXC.wxVkey=4
var tWE=_n('view')
_rz(z,tWE,'class',212,e,s,gg)
var eXE=_n('view')
_rz(z,eXE,'class',213,e,s,gg)
var bYE=_v()
_(eXE,bYE)
var oZE=function(o2E,x1E,f3E,gg){
var h5E=_mz(z,'button',['bindtap',216,'class',1,'data-key',2,'data-value',3],[],o2E,x1E,gg)
var o6E=_n('text')
_rz(z,o6E,'class',220,o2E,x1E,gg)
var c7E=_oz(z,221,o2E,x1E,gg)
_(o6E,c7E)
_(h5E,o6E)
var o8E=_oz(z,222,o2E,x1E,gg)
_(h5E,o8E)
_(f3E,h5E)
return f3E
}
bYE.wxXCkey=2
_2z(z,214,oZE,e,s,gg,bYE,'item','index','id')
_(tWE,eXE)
var l9E=_n('view')
_rz(z,l9E,'class',223,e,s,gg)
var a0E=_oz(z,224,e,s,gg)
_(l9E,a0E)
_(tWE,l9E)
_(aXC,tWE)
}
else if(_oz(z,225,e,s,gg)){aXC.wxVkey=5
var tAF=_n('view')
_rz(z,tAF,'class',226,e,s,gg)
var eBF=_n('view')
_rz(z,eBF,'class',227,e,s,gg)
var bCF=_mz(z,'button',['bindtap',228,'class',1,'data-action',2],[],e,s,gg)
var oDF=_oz(z,231,e,s,gg)
_(bCF,oDF)
_(eBF,bCF)
var xEF=_mz(z,'scroll-view',['class',232,'scrollIntoView',1,'scrollX',2],[],e,s,gg)
var oFF=_n('view')
_rz(z,oFF,'class',235,e,s,gg)
var fGF=_v()
_(oFF,fGF)
var cHF=function(oJF,hIF,cKF,gg){
var lMF=_mz(z,'button',['bindtap',238,'class',1,'data-id',2,'id',3],[],oJF,hIF,gg)
var aNF=_oz(z,242,oJF,hIF,gg)
_(lMF,aNF)
_(cKF,lMF)
return cKF
}
fGF.wxXCkey=2
_2z(z,236,cHF,e,s,gg,fGF,'item','index','id')
_(xEF,oFF)
_(eBF,xEF)
_(tAF,eBF)
var tOF=_n('view')
_rz(z,tOF,'class',243,e,s,gg)
var ePF=_mz(z,'button',['ariaLabel',244,'bindtap',1,'data-action',2,'disabled',3],[],e,s,gg)
var bQF=_oz(z,248,e,s,gg)
_(ePF,bQF)
_(tOF,ePF)
var oRF=_n('text')
var xSF=_oz(z,249,e,s,gg)
_(oRF,xSF)
_(tOF,oRF)
var oTF=_mz(z,'button',['ariaLabel',250,'bindtap',1,'data-action',2,'disabled',3],[],e,s,gg)
var fUF=_oz(z,254,e,s,gg)
_(oTF,fUF)
_(tOF,oTF)
var cVF=_mz(z,'button',['bindtap',255,'class',1,'data-action',2,'disabled',3,'id',4],[],e,s,gg)
var hWF=_oz(z,260,e,s,gg)
_(cVF,hWF)
_(tOF,cVF)
var oXF=_mz(z,'button',['bindtap',261,'data-action',1],[],e,s,gg)
var cYF=_oz(z,263,e,s,gg)
_(oXF,cYF)
_(tOF,oXF)
var oZF=_mz(z,'button',['bindtap',264,'data-action',1],[],e,s,gg)
var l1F=_oz(z,266,e,s,gg)
_(oZF,l1F)
_(tOF,oZF)
_(tAF,tOF)
var a2F=_n('view')
_rz(z,a2F,'class',267,e,s,gg)
var e4F=_mz(z,'button',['bindtap',268,'data-action',1,'disabled',2],[],e,s,gg)
var b5F=_oz(z,271,e,s,gg)
_(e4F,b5F)
_(a2F,e4F)
var o6F=_mz(z,'button',['bindtap',272,'data-action',1,'disabled',2],[],e,s,gg)
var x7F=_oz(z,275,e,s,gg)
_(o6F,x7F)
_(a2F,o6F)
var o8F=_mz(z,'button',['bindtap',276,'data-action',1,'disabled',2],[],e,s,gg)
var f9F=_oz(z,279,e,s,gg)
_(o8F,f9F)
_(a2F,o8F)
var t3F=_v()
_(a2F,t3F)
if(_oz(z,280,e,s,gg)){t3F.wxVkey=1
var c0F=_mz(z,'button',['bindtap',281,'class',1,'data-action',2,'disabled',3],[],e,s,gg)
var hAG=_oz(z,285,e,s,gg)
_(c0F,hAG)
_(t3F,c0F)
}
t3F.wxXCkey=1
_(tAF,a2F)
_(aXC,tAF)
}
else if(_oz(z,286,e,s,gg)){aXC.wxVkey=6
var oBG=_n('view')
_rz(z,oBG,'class',287,e,s,gg)
var cCG=_n('view')
_rz(z,cCG,'class',288,e,s,gg)
var oDG=_mz(z,'button',['bindtap',289,'class',1,'data-mode',2],[],e,s,gg)
var lEG=_n('text')
var aFG=_oz(z,292,e,s,gg)
_(lEG,aFG)
_(oDG,lEG)
var tGG=_n('text')
_rz(z,tGG,'class',293,e,s,gg)
var eHG=_oz(z,294,e,s,gg)
_(tGG,eHG)
_(oDG,tGG)
_(cCG,oDG)
var bIG=_mz(z,'button',['bindtap',295,'class',1,'data-mode',2],[],e,s,gg)
var oJG=_n('text')
var xKG=_oz(z,298,e,s,gg)
_(oJG,xKG)
_(bIG,oJG)
var oLG=_n('text')
_rz(z,oLG,'class',299,e,s,gg)
var fMG=_oz(z,300,e,s,gg)
_(oLG,fMG)
_(bIG,oLG)
_(cCG,bIG)
_(oBG,cCG)
var cNG=_n('view')
_rz(z,cNG,'class',301,e,s,gg)
var hOG=_mz(z,'button',['bindtap',302,'class',1,'data-mode',2],[],e,s,gg)
var oPG=_n('text')
var cQG=_oz(z,305,e,s,gg)
_(oPG,cQG)
_(hOG,oPG)
var oRG=_n('text')
_rz(z,oRG,'class',306,e,s,gg)
var lSG=_oz(z,307,e,s,gg)
_(oRG,lSG)
_(hOG,oRG)
_(cNG,hOG)
var aTG=_mz(z,'button',['bindtap',308,'class',1,'data-mode',2],[],e,s,gg)
var tUG=_n('text')
var eVG=_oz(z,311,e,s,gg)
_(tUG,eVG)
_(aTG,tUG)
var bWG=_n('text')
_rz(z,bWG,'class',312,e,s,gg)
var oXG=_oz(z,313,e,s,gg)
_(bWG,oXG)
_(aTG,bWG)
_(cNG,aTG)
_(oBG,cNG)
_(aXC,oBG)
}
else{aXC.wxVkey=7
var xYG=_n('view')
_rz(z,xYG,'class',314,e,s,gg)
var f1G=_n('view')
_rz(z,f1G,'class',315,e,s,gg)
var c2G=_mz(z,'image',['class',316,'mode',1,'src',2],[],e,s,gg)
_(f1G,c2G)
var h3G=_mz(z,'button',['bindtap',319,'class',1],[],e,s,gg)
var o4G=_oz(z,321,e,s,gg)
_(h3G,o4G)
_(f1G,h3G)
var c5G=_mz(z,'button',['bindtap',322,'class',1,'data-key',2,'data-value',3],[],e,s,gg)
var o6G=_oz(z,326,e,s,gg)
_(c5G,o6G)
_(f1G,c5G)
_(xYG,f1G)
var oZG=_v()
_(xYG,oZG)
if(_oz(z,327,e,s,gg)){oZG.wxVkey=1
var l7G=_n('view')
_rz(z,l7G,'class',328,e,s,gg)
var a8G=_v()
_(l7G,a8G)
var t9G=function(bAH,e0G,oBH,gg){
var oDH=_mz(z,'button',['bindtap',331,'class',1,'data-key',2,'data-value',3],[],bAH,e0G,gg)
var fEH=_oz(z,335,bAH,e0G,gg)
_(oDH,fEH)
_(oBH,oDH)
return oBH
}
a8G.wxXCkey=2
_2z(z,329,t9G,e,s,gg,a8G,'item','index','0')
_(oZG,l7G)
}
else{oZG.wxVkey=2
var cFH=_n('view')
_rz(z,cFH,'class',336,e,s,gg)
var hGH=_oz(z,337,e,s,gg)
_(cFH,hGH)
_(oZG,cFH)
}
oZG.wxXCkey=1
_(aXC,xYG)
}
aXC.wxXCkey=1
_(oVC,lWC)
}
else if(_oz(z,338,e,s,gg)){oVC.wxVkey=2
var oHH=_n('view')
_rz(z,oHH,'class',339,e,s,gg)
var oJH=_mz(z,'scroll-view',['class',340,'scrollIntoView',1,'scrollX',2],[],e,s,gg)
var lKH=_n('view')
_rz(z,lKH,'class',343,e,s,gg)
var aLH=_v()
_(lKH,aLH)
var tMH=function(bOH,eNH,oPH,gg){
var oRH=_mz(z,'button',['ariaLabel',346,'bindtap',1,'class',2,'data-value',3,'disabled',4,'id',5],[],bOH,eNH,gg)
var fSH=_oz(z,352,bOH,eNH,gg)
_(oRH,fSH)
_(oPH,oRH)
return oPH
}
aLH.wxXCkey=2
_2z(z,344,tMH,e,s,gg,aLH,'item','index','id')
_(oJH,lKH)
_(oHH,oJH)
var cIH=_v()
_(oHH,cIH)
if(_oz(z,353,e,s,gg)){cIH.wxVkey=1
var cTH=_n('view')
_rz(z,cTH,'class',354,e,s,gg)
var hUH=_v()
_(cTH,hUH)
var oVH=function(oXH,cWH,lYH,gg){
var t1H=_mz(z,'button',['bindtap',357,'class',1,'data-key',2,'data-value',3,'disabled',4],[],oXH,cWH,gg)
var e2H=_oz(z,362,oXH,cWH,gg)
_(t1H,e2H)
_(lYH,t1H)
return lYH
}
hUH.wxXCkey=2
_2z(z,355,oVH,e,s,gg,hUH,'item','index','*this')
_(cIH,cTH)
}
else if(_oz(z,363,e,s,gg)){cIH.wxVkey=2
var b3H=_n('view')
_rz(z,b3H,'class',364,e,s,gg)
var o4H=_mz(z,'button',['bindtap',365,'class',1,'data-key',2,'disabled',3],[],e,s,gg)
var x5H=_n('text')
_rz(z,x5H,'class',369,e,s,gg)
var o6H=_oz(z,370,e,s,gg)
_(x5H,o6H)
_(o4H,x5H)
_(b3H,o4H)
var f7H=_mz(z,'button',['bindtap',371,'class',1,'data-key',2,'disabled',3],[],e,s,gg)
var c8H=_oz(z,375,e,s,gg)
_(f7H,c8H)
_(b3H,f7H)
_(cIH,b3H)
}
var h9H=_mz(z,'view',['ariaLive',376,'class',1],[],e,s,gg)
var o0H=_oz(z,378,e,s,gg)
_(h9H,o0H)
_(oHH,h9H)
var cAI=_n('view')
_rz(z,cAI,'class',379,e,s,gg)
var lCI=_n('text')
_rz(z,lCI,'class',380,e,s,gg)
var aDI=_oz(z,381,e,s,gg)
_(lCI,aDI)
_(cAI,lCI)
var oBI=_v()
_(cAI,oBI)
if(_oz(z,382,e,s,gg)){oBI.wxVkey=1
var tEI=_mz(z,'button',['bindtap',383,'class',1],[],e,s,gg)
var eFI=_oz(z,385,e,s,gg)
_(tEI,eFI)
_(oBI,tEI)
}
else if(_oz(z,386,e,s,gg)){oBI.wxVkey=2
var bGI=_mz(z,'button',['bindtap',387,'class',1,'disabled',2],[],e,s,gg)
var oHI=_oz(z,390,e,s,gg)
_(bGI,oHI)
_(oBI,bGI)
}
oBI.wxXCkey=1
_(oHH,cAI)
cIH.wxXCkey=1
_(oVC,oHH)
}
else if(_oz(z,391,e,s,gg)){oVC.wxVkey=3
var xII=_n('view')
_rz(z,xII,'class',392,e,s,gg)
var oJI=_n('view')
_rz(z,oJI,'class',393,e,s,gg)
var fKI=_n('text')
_rz(z,fKI,'class',394,e,s,gg)
var cLI=_oz(z,395,e,s,gg)
_(fKI,cLI)
_(oJI,fKI)
var hMI=_n('text')
_rz(z,hMI,'class',396,e,s,gg)
var oNI=_oz(z,397,e,s,gg)
_(hMI,oNI)
_(oJI,hMI)
_(xII,oJI)
var cOI=_mz(z,'scroll-view',['class',398,'scrollX',1],[],e,s,gg)
var oPI=_n('view')
_rz(z,oPI,'class',400,e,s,gg)
var lQI=_v()
_(oPI,lQI)
var aRI=function(eTI,tSI,bUI,gg){
var xWI=_mz(z,'button',['bindtap',403,'class',1,'data-index',2],[],eTI,tSI,gg)
var oXI=_v()
_(xWI,oXI)
if(_oz(z,406,eTI,tSI,gg)){oXI.wxVkey=1
var fYI=_mz(z,'image',['class',407,'mode',1,'src',2],[],eTI,tSI,gg)
_(oXI,fYI)
}
var cZI=_n('text')
var h1I=_oz(z,410,eTI,tSI,gg)
_(cZI,h1I)
_(xWI,cZI)
var o2I=_n('text')
_rz(z,o2I,'class',411,eTI,tSI,gg)
var c3I=_oz(z,412,eTI,tSI,gg)
_(o2I,c3I)
_(xWI,o2I)
oXI.wxXCkey=1
_(bUI,xWI)
return bUI
}
lQI.wxXCkey=2
_2z(z,401,aRI,e,s,gg,lQI,'item','index','index')
_(cOI,oPI)
_(xII,cOI)
_(oVC,xII)
}
else{oVC.wxVkey=4
var o4I=_n('view')
_rz(z,o4I,'class',413,e,s,gg)
var l5I=_n('view')
_rz(z,l5I,'class',414,e,s,gg)
var a6I=_v()
_(l5I,a6I)
var t7I=function(b9I,e8I,o0I,gg){
var oBJ=_mz(z,'button',['bindtap',417,'class',1,'data-index',2],[],b9I,e8I,gg)
var fCJ=_mz(z,'canvas',['class',420,'id',1,'style',2,'type',3],[],b9I,e8I,gg)
_(oBJ,fCJ)
var cDJ=_n('view')
_rz(z,cDJ,'class',424,b9I,e8I,gg)
var hEJ=_oz(z,425,b9I,e8I,gg)
_(cDJ,hEJ)
_(oBJ,cDJ)
_(o0I,oBJ)
return o0I
}
a6I.wxXCkey=2
_2z(z,415,t7I,e,s,gg,a6I,'item','index','draw')
_(o4I,l5I)
var oFJ=_n('view')
_rz(z,oFJ,'class',426,e,s,gg)
var cGJ=_mz(z,'button',['bindtap',427,'class',1],[],e,s,gg)
var oHJ=_oz(z,429,e,s,gg)
_(cGJ,oHJ)
_(oFJ,cGJ)
var lIJ=_mz(z,'button',['bindtap',430,'class',1],[],e,s,gg)
var aJJ=_oz(z,432,e,s,gg)
_(lIJ,aJJ)
_(oFJ,lIJ)
_(o4I,oFJ)
_(oVC,o4I)
}
var tKJ=_n('view')
_rz(z,tKJ,'class',433,e,s,gg)
var eLJ=_v()
_(tKJ,eLJ)
if(_oz(z,434,e,s,gg)){eLJ.wxVkey=1
var oNJ=_mz(z,'button',['bindtap',435,'class',1,'id',2],[],e,s,gg)
var xOJ=_n('image')
_rz(z,xOJ,'src',438,e,s,gg)
_(oNJ,xOJ)
var oPJ=_oz(z,439,e,s,gg)
_(oNJ,oPJ)
_(eLJ,oNJ)
var bMJ=_v()
_(eLJ,bMJ)
if(_oz(z,440,e,s,gg)){bMJ.wxVkey=1
var fQJ=_mz(z,'button',['bindtap',441,'class',1,'id',2],[],e,s,gg)
var cRJ=_n('image')
_rz(z,cRJ,'src',444,e,s,gg)
_(fQJ,cRJ)
var hSJ=_oz(z,445,e,s,gg)
_(fQJ,hSJ)
_(bMJ,fQJ)
}
else{bMJ.wxVkey=2
var oTJ=_mz(z,'button',['bindtap',446,'class',1],[],e,s,gg)
var cUJ=_n('image')
_rz(z,cUJ,'src',448,e,s,gg)
_(oTJ,cUJ)
var oVJ=_oz(z,449,e,s,gg)
_(oTJ,oVJ)
_(bMJ,oTJ)
}
var lWJ=_mz(z,'button',['bindtap',450,'class',1,'id',2],[],e,s,gg)
var aXJ=_n('image')
_rz(z,aXJ,'src',453,e,s,gg)
_(lWJ,aXJ)
var tYJ=_oz(z,454,e,s,gg)
_(lWJ,tYJ)
_(eLJ,lWJ)
bMJ.wxXCkey=1
}
else if(_oz(z,455,e,s,gg)){eLJ.wxVkey=2
var eZJ=_mz(z,'button',['bindtap',456,'class',1],[],e,s,gg)
var b1J=_oz(z,458,e,s,gg)
_(eZJ,b1J)
_(eLJ,eZJ)
var o2J=_mz(z,'button',['bindtap',459,'class',1,'disabled',2],[],e,s,gg)
var x3J=_oz(z,462,e,s,gg)
_(o2J,x3J)
_(eLJ,o2J)
}
else{eLJ.wxVkey=3
var o4J=_mz(z,'button',['bindtap',463,'class',1],[],e,s,gg)
var f5J=_oz(z,465,e,s,gg)
_(o4J,f5J)
_(eLJ,o4J)
var c6J=_mz(z,'button',['bindtap',466,'class',1],[],e,s,gg)
var h7J=_oz(z,468,e,s,gg)
_(c6J,h7J)
_(eLJ,c6J)
}
eLJ.wxXCkey=1
_(cUC,tKJ)
oVC.wxXCkey=1
_(oH,cUC)
}
hG.wxXCkey=1
oH.wxXCkey=1
_(r,cF)
var oB=_v()
_(r,oB)
if(_oz(z,469,e,s,gg)){oB.wxVkey=1
var o8J=_mz(z,'view',['class',470,'style',1],[],e,s,gg)
var c9J=_mz(z,'view',['class',472,'style',1],[],e,s,gg)
var o0J=_mz(z,'button',['ariaLabel',474,'bindtap',1,'class',2],[],e,s,gg)
var lAK=_n('image')
_rz(z,lAK,'src',477,e,s,gg)
_(o0J,lAK)
_(c9J,o0J)
var aBK=_n('text')
_rz(z,aBK,'class',478,e,s,gg)
var tCK=_oz(z,479,e,s,gg)
_(aBK,tCK)
_(c9J,aBK)
_(o8J,c9J)
var eDK=_mz(z,'image',['bindtap',480,'class',1,'mode',2,'showMenuByLongpress',3,'src',4],[],e,s,gg)
_(o8J,eDK)
var bEK=_n('view')
_rz(z,bEK,'class',485,e,s,gg)
var oFK=_oz(z,486,e,s,gg)
_(bEK,oFK)
var xGK=_mz(z,'button',['bindtap',487,'class',1,'disabled',2],[],e,s,gg)
var oHK=_oz(z,490,e,s,gg)
_(xGK,oHK)
_(bEK,xGK)
_(o8J,bEK)
var fIK=_n('view')
_rz(z,fIK,'class',491,e,s,gg)
var cJK=_mz(z,'button',['bindtap',492,'class',1,'disabled',2],[],e,s,gg)
var hKK=_oz(z,495,e,s,gg)
_(cJK,hKK)
_(fIK,cJK)
var oLK=_mz(z,'button',['bindtap',496,'class',1,'disabled',2],[],e,s,gg)
var cMK=_oz(z,499,e,s,gg)
_(oLK,cMK)
_(fIK,oLK)
_(o8J,fIK)
_(oB,o8J)
}
var oNK=_mz(z,'canvas',['class',500,'id',1,'type',2],[],e,s,gg)
_(r,oNK)
var xC=_v()
_(r,xC)
if(_oz(z,503,e,s,gg)){xC.wxVkey=1
var lOK=_mz(z,'view',['class',504,'style',1],[],e,s,gg)
var tQK=_mz(z,'view',['class',506,'style',1],[],e,s,gg)
var eRK=_mz(z,'button',['ariaLabel',508,'bindtap',1,'class',2,'disabled',3],[],e,s,gg)
var bSK=_n('image')
_rz(z,bSK,'src',512,e,s,gg)
_(eRK,bSK)
_(tQK,eRK)
var oTK=_n('text')
_rz(z,oTK,'class',513,e,s,gg)
var xUK=_oz(z,514,e,s,gg)
_(oTK,xUK)
_(tQK,oTK)
_(lOK,tQK)
var aPK=_v()
_(lOK,aPK)
if(_oz(z,515,e,s,gg)){aPK.wxVkey=1
var oVK=_n('view')
_rz(z,oVK,'class',516,e,s,gg)
var fWK=_mz(z,'canvas',['ariaLabel',517,'bindtap',1,'id',2,'style',3,'type',4],[],e,s,gg)
_(oVK,fWK)
var cXK=_mz(z,'button',['ariaLabel',522,'bindtap',1,'class',2],[],e,s,gg)
var hYK=_n('image')
_rz(z,hYK,'src',525,e,s,gg)
_(cXK,hYK)
_(oVK,cXK)
_(aPK,oVK)
}
var oZK=_mz(z,'scroll-view',['class',526,'scrollY',1],[],e,s,gg)
var c1K=_v()
_(oZK,c1K)
if(_oz(z,528,e,s,gg)){c1K.wxVkey=1
var t5K=_mz(z,'image',['class',529,'mode',1,'src',2],[],e,s,gg)
_(c1K,t5K)
}
var o2K=_v()
_(oZK,o2K)
if(_oz(z,532,e,s,gg)){o2K.wxVkey=1
var e6K=_n('view')
_rz(z,e6K,'class',533,e,s,gg)
var b7K=_n('view')
_rz(z,b7K,'class',534,e,s,gg)
_(e6K,b7K)
var o8K=_oz(z,535,e,s,gg)
_(e6K,o8K)
_(o2K,e6K)
}
var l3K=_v()
_(oZK,l3K)
if(_oz(z,536,e,s,gg)){l3K.wxVkey=1
var x9K=_n('view')
_rz(z,x9K,'class',537,e,s,gg)
var o0K=_oz(z,538,e,s,gg)
_(x9K,o0K)
_(l3K,x9K)
}
var a4K=_v()
_(oZK,a4K)
if(_oz(z,539,e,s,gg)){a4K.wxVkey=1
var cBL=_n('view')
_rz(z,cBL,'class',540,e,s,gg)
var hCL=_n('text')
_rz(z,hCL,'class',541,e,s,gg)
var oDL=_oz(z,542,e,s,gg)
_(hCL,oDL)
_(cBL,hCL)
var cEL=_mz(z,'button',['bindtap',543,'class',1],[],e,s,gg)
var oFL=_oz(z,545,e,s,gg)
_(cEL,oFL)
_(cBL,cEL)
_(a4K,cBL)
var lGL=_mz(z,'textarea',['bindinput',546,'class',1,'disabled',2,'maxlength',3,'value',4],[],e,s,gg)
_(a4K,lGL)
var fAL=_v()
_(a4K,fAL)
if(_oz(z,551,e,s,gg)){fAL.wxVkey=1
var aHL=_n('view')
_rz(z,aHL,'class',552,e,s,gg)
var tIL=_oz(z,553,e,s,gg)
_(aHL,tIL)
var eJL=_n('view')
var bKL=_oz(z,554,e,s,gg)
_(eJL,bKL)
_(aHL,eJL)
_(fAL,aHL)
}
else if(_oz(z,555,e,s,gg)){fAL.wxVkey=2
var oLL=_n('view')
_rz(z,oLL,'class',556,e,s,gg)
var xML=_n('text')
_rz(z,xML,'class',557,e,s,gg)
var oNL=_oz(z,558,e,s,gg)
_(xML,oNL)
_(oLL,xML)
var fOL=_mz(z,'button',['bindtap',559,'class',1],[],e,s,gg)
var cPL=_oz(z,561,e,s,gg)
_(fOL,cPL)
_(oLL,fOL)
_(fAL,oLL)
}
fAL.wxXCkey=1
}
else if(_oz(z,562,e,s,gg)){a4K.wxVkey=2
var hQL=_n('view')
_rz(z,hQL,'class',563,e,s,gg)
var oRL=_oz(z,564,e,s,gg)
_(hQL,oRL)
_(a4K,hQL)
}
else if(_oz(z,565,e,s,gg)){a4K.wxVkey=3
var cSL=_n('view')
_rz(z,cSL,'class',566,e,s,gg)
var oTL=_n('text')
_rz(z,oTL,'class',567,e,s,gg)
var lUL=_oz(z,568,e,s,gg)
_(oTL,lUL)
_(cSL,oTL)
var aVL=_oz(z,569,e,s,gg)
_(cSL,aVL)
_(a4K,cSL)
var tWL=_v()
_(a4K,tWL)
var eXL=function(oZL,bYL,x1L,gg){
var f3L=_mz(z,'button',['bindtap',572,'class',1,'data-index',2],[],oZL,bYL,gg)
var c4L=_n('view')
_rz(z,c4L,'class',575,oZL,bYL,gg)
var h5L=_oz(z,576,oZL,bYL,gg)
_(c4L,h5L)
var o6L=_n('text')
_rz(z,o6L,'class',577,oZL,bYL,gg)
var c7L=_oz(z,578,oZL,bYL,gg)
_(o6L,c7L)
_(c4L,o6L)
_(f3L,c4L)
var o8L=_n('view')
_rz(z,o8L,'class',579,oZL,bYL,gg)
var l9L=_oz(z,580,oZL,bYL,gg)
_(o8L,l9L)
_(f3L,o8L)
_(x1L,f3L)
return x1L
}
tWL.wxXCkey=2
_2z(z,570,eXL,e,s,gg,tWL,'item','index','index')
var a0L=_n('view')
_rz(z,a0L,'class',581,e,s,gg)
var tAM=_oz(z,582,e,s,gg)
_(a0L,tAM)
_(a4K,a0L)
}
else if(_oz(z,583,e,s,gg)){a4K.wxVkey=4
var eBM=_v()
_(a4K,eBM)
if(_oz(z,584,e,s,gg)){eBM.wxVkey=1
var oDM=_n('view')
_rz(z,oDM,'class',585,e,s,gg)
var xEM=_oz(z,586,e,s,gg)
_(oDM,xEM)
var oFM=_n('view')
var fGM=_oz(z,587,e,s,gg)
_(oFM,fGM)
_(oDM,oFM)
_(eBM,oDM)
}
else{eBM.wxVkey=2
var cHM=_n('view')
_rz(z,cHM,'class',588,e,s,gg)
var hIM=_oz(z,589,e,s,gg)
_(cHM,hIM)
_(eBM,cHM)
}
var oJM=_v()
_(a4K,oJM)
var cKM=function(lMM,oLM,aNM,gg){
var ePM=_mz(z,'button',['bindtap',592,'class',1,'data-index',2],[],lMM,oLM,gg)
var bQM=_n('view')
_rz(z,bQM,'class',595,lMM,oLM,gg)
var oRM=_n('text')
_rz(z,oRM,'class',596,lMM,oLM,gg)
var xSM=_oz(z,597,lMM,oLM,gg)
_(oRM,xSM)
_(bQM,oRM)
var oTM=_n('text')
_rz(z,oTM,'class',598,lMM,oLM,gg)
var fUM=_oz(z,599,lMM,oLM,gg)
_(oTM,fUM)
_(bQM,oTM)
_(ePM,bQM)
var cVM=_n('view')
_rz(z,cVM,'class',600,lMM,oLM,gg)
var hWM=_mz(z,'view',['class',601,'style',1],[],lMM,oLM,gg)
_(cVM,hWM)
var oXM=_mz(z,'view',['class',603,'style',1],[],lMM,oLM,gg)
_(cVM,oXM)
var cYM=_mz(z,'view',['class',605,'style',1],[],lMM,oLM,gg)
_(cVM,cYM)
_(ePM,cVM)
_(aNM,ePM)
return aNM
}
oJM.wxXCkey=2
_2z(z,590,cKM,e,s,gg,oJM,'item','index','index')
var bCM=_v()
_(a4K,bCM)
if(_oz(z,607,e,s,gg)){bCM.wxVkey=1
var oZM=_v()
_(bCM,oZM)
if(_oz(z,608,e,s,gg)){oZM.wxVkey=1
var a2M=_mz(z,'button',['bindtap',609,'class',1,'disabled',2],[],e,s,gg)
var t3M=_oz(z,612,e,s,gg)
_(a2M,t3M)
_(oZM,a2M)
}
else if(_oz(z,613,e,s,gg)){oZM.wxVkey=2
var e4M=_n('view')
_rz(z,e4M,'class',614,e,s,gg)
var b5M=_oz(z,615,e,s,gg)
_(e4M,b5M)
_(oZM,e4M)
}
var l1M=_v()
_(bCM,l1M)
if(_oz(z,616,e,s,gg)){l1M.wxVkey=1
var o6M=_n('view')
var x7M=_n('view')
_rz(z,x7M,'class',617,e,s,gg)
var o8M=_oz(z,618,e,s,gg)
_(x7M,o8M)
_(o6M,x7M)
var f9M=_v()
_(o6M,f9M)
var c0M=function(oBN,hAN,cCN,gg){
var lEN=_n('view')
_rz(z,lEN,'class',621,oBN,hAN,gg)
var tGN=_oz(z,622,oBN,hAN,gg)
_(lEN,tGN)
var aFN=_v()
_(lEN,aFN)
if(_oz(z,623,oBN,hAN,gg)){aFN.wxVkey=1
var eHN=_n('text')
_rz(z,eHN,'class',624,oBN,hAN,gg)
var bIN=_oz(z,625,oBN,hAN,gg)
_(eHN,bIN)
_(aFN,eHN)
}
aFN.wxXCkey=1
_(cCN,lEN)
return cCN
}
f9M.wxXCkey=2
_2z(z,619,c0M,e,s,gg,f9M,'item','index','index')
_(l1M,o6M)
}
oZM.wxXCkey=1
l1M.wxXCkey=1
}
eBM.wxXCkey=1
bCM.wxXCkey=1
}
c1K.wxXCkey=1
o2K.wxXCkey=1
l3K.wxXCkey=1
a4K.wxXCkey=1
_(lOK,oZK)
var oJN=_n('view')
_rz(z,oJN,'class',626,e,s,gg)
var xKN=_v()
_(oJN,xKN)
if(_oz(z,627,e,s,gg)){xKN.wxVkey=1
var oLN=_mz(z,'button',['bindtap',628,'class',1,'disabled',2],[],e,s,gg)
var fMN=_oz(z,631,e,s,gg)
_(oLN,fMN)
_(xKN,oLN)
var cNN=_mz(z,'button',['bindtap',632,'class',1,'disabled',2],[],e,s,gg)
var hON=_oz(z,635,e,s,gg)
_(cNN,hON)
_(xKN,cNN)
}
else{xKN.wxVkey=2
var oPN=_v()
_(xKN,oPN)
if(_oz(z,636,e,s,gg)){oPN.wxVkey=1
var cQN=_mz(z,'button',['bindtap',637,'class',1,'data-action',2,'disabled',3],[],e,s,gg)
var oRN=_oz(z,641,e,s,gg)
_(cQN,oRN)
_(oPN,cQN)
}
else if(_oz(z,642,e,s,gg)){oPN.wxVkey=2
var lSN=_mz(z,'button',['bindtouchcancel',643,'bindtouchend',1,'bindtouchstart',2,'class',3],[],e,s,gg)
var aTN=_oz(z,647,e,s,gg)
_(lSN,aTN)
_(oPN,lSN)
}
else{oPN.wxVkey=3
var tUN=_mz(z,'button',['bindtap',648,'class',1],[],e,s,gg)
var eVN=_oz(z,650,e,s,gg)
_(tUN,eVN)
_(oPN,tUN)
}
var bWN=_mz(z,'button',['bindtap',651,'class',1,'disabled',2],[],e,s,gg)
var oXN=_oz(z,654,e,s,gg)
_(bWN,oXN)
_(xKN,bWN)
oPN.wxXCkey=1
}
xKN.wxXCkey=1
_(lOK,oJN)
aPK.wxXCkey=1
_(xC,lOK)
}
var oD=_v()
_(r,oD)
if(_oz(z,655,e,s,gg)){oD.wxVkey=1
var xYN=_mz(z,'view',['class',656,'style',1],[],e,s,gg)
var oZN=_mz(z,'view',['class',658,'style',1],[],e,s,gg)
var f1N=_mz(z,'button',['ariaLabel',660,'bindtap',1,'class',2],[],e,s,gg)
var c2N=_n('image')
_rz(z,c2N,'src',663,e,s,gg)
_(f1N,c2N)
_(oZN,f1N)
var h3N=_n('text')
_rz(z,h3N,'class',664,e,s,gg)
var o4N=_oz(z,665,e,s,gg)
_(h3N,o4N)
_(oZN,h3N)
_(xYN,oZN)
var c5N=_mz(z,'scroll-view',['class',666,'scrollX',1],[],e,s,gg)
var o6N=_n('view')
_rz(z,o6N,'class',668,e,s,gg)
var l7N=_v()
_(o6N,l7N)
var a8N=function(e0N,t9N,bAO,gg){
var xCO=_mz(z,'button',['bindtap',671,'class',1,'data-index',2],[],e0N,t9N,gg)
var oDO=_oz(z,674,e0N,t9N,gg)
_(xCO,oDO)
_(bAO,xCO)
return bAO
}
l7N.wxXCkey=2
_2z(z,669,a8N,e,s,gg,l7N,'item','index','key')
_(c5N,o6N)
_(xYN,c5N)
var fEO=_n('view')
_rz(z,fEO,'class',675,e,s,gg)
var cFO=_oz(z,676,e,s,gg)
_(fEO,cFO)
_(xYN,fEO)
var hGO=_mz(z,'scroll-view',['class',677,'scrollTop',1,'scrollY',2],[],e,s,gg)
var oHO=_v()
_(hGO,oHO)
var cIO=function(lKO,oJO,aLO,gg){
var eNO=_n('view')
_rz(z,eNO,'class',682,lKO,oJO,gg)
var oPO=_n('view')
_rz(z,oPO,'class',683,lKO,oJO,gg)
var xQO=_oz(z,684,lKO,oJO,gg)
_(oPO,xQO)
_(eNO,oPO)
var bOO=_v()
_(eNO,bOO)
if(_oz(z,685,lKO,oJO,gg)){bOO.wxVkey=1
var oRO=_n('view')
_rz(z,oRO,'class',686,lKO,oJO,gg)
var fSO=_oz(z,687,lKO,oJO,gg)
_(oRO,fSO)
_(bOO,oRO)
}
var cTO=_v()
_(eNO,cTO)
var hUO=function(cWO,oVO,oXO,gg){
var aZO=_n('view')
_rz(z,aZO,'class',691,cWO,oVO,gg)
var t1O=_v()
_(aZO,t1O)
var e2O=function(o4O,b3O,x5O,gg){
var f7O=_n('view')
_rz(z,f7O,'class',695,o4O,b3O,gg)
var c8O=_oz(z,696,o4O,b3O,gg)
_(f7O,c8O)
_(x5O,f7O)
return x5O
}
t1O.wxXCkey=2
_2z(z,693,e2O,cWO,oVO,gg,t1O,'cell','index','index')
_(oXO,aZO)
return oXO
}
cTO.wxXCkey=2
_2z(z,689,hUO,lKO,oJO,gg,cTO,'row','index','0')
bOO.wxXCkey=1
_(aLO,eNO)
return aLO
}
oHO.wxXCkey=2
_2z(z,680,cIO,e,s,gg,oHO,'item','index','title')
_(xYN,hGO)
_(oD,xYN)
}
var fE=_v()
_(r,fE)
if(_oz(z,697,e,s,gg)){fE.wxVkey=1
var h9O=_mz(z,'view',['class',698,'style',1],[],e,s,gg)
var o0O=_mz(z,'view',['class',700,'style',1],[],e,s,gg)
var cAP=_mz(z,'button',['bindtap',702,'class',1],[],e,s,gg)
var oBP=_oz(z,704,e,s,gg)
_(cAP,oBP)
_(o0O,cAP)
var lCP=_n('text')
_rz(z,lCP,'class',705,e,s,gg)
var aDP=_oz(z,706,e,s,gg)
_(lCP,aDP)
_(o0O,lCP)
var tEP=_mz(z,'button',['bindtap',707,'class',1,'disabled',2],[],e,s,gg)
var eFP=_oz(z,710,e,s,gg)
_(tEP,eFP)
_(o0O,tEP)
_(h9O,o0O)
var bGP=_mz(z,'scroll-view',['class',711,'scrollY',1],[],e,s,gg)
var xIP=_n('view')
_rz(z,xIP,'class',713,e,s,gg)
var oJP=_n('text')
_rz(z,oJP,'class',714,e,s,gg)
var fKP=_oz(z,715,e,s,gg)
_(oJP,fKP)
_(xIP,oJP)
var cLP=_mz(z,'button',['bindtap',716,'class',1],[],e,s,gg)
var hMP=_oz(z,718,e,s,gg)
_(cLP,hMP)
_(xIP,cLP)
_(bGP,xIP)
var oNP=_n('view')
_rz(z,oNP,'class',719,e,s,gg)
var cOP=_oz(z,720,e,s,gg)
_(oNP,cOP)
_(bGP,oNP)
var oPP=_n('view')
_rz(z,oPP,'class',721,e,s,gg)
var lQP=_v()
_(oPP,lQP)
var aRP=function(eTP,tSP,bUP,gg){
var xWP=_n('view')
_rz(z,xWP,'class',724,eTP,tSP,gg)
var oXP=_v()
_(xWP,oXP)
if(_oz(z,725,eTP,tSP,gg)){oXP.wxVkey=1
var fYP=_mz(z,'image',['mode',726,'src',1],[],eTP,tSP,gg)
_(oXP,fYP)
}
else{oXP.wxVkey=2
var cZP=_n('view')
var h1P=_oz(z,728,eTP,tSP,gg)
_(cZP,h1P)
_(oXP,cZP)
}
var o2P=_n('text')
var c3P=_oz(z,729,eTP,tSP,gg)
_(o2P,c3P)
_(xWP,o2P)
var o4P=_mz(z,'button',['bindtap',730,'class',1,'data-index',2,'disabled',3],[],eTP,tSP,gg)
var l5P=_oz(z,734,eTP,tSP,gg)
_(o4P,l5P)
_(xWP,o4P)
oXP.wxXCkey=1
_(bUP,xWP)
return bUP
}
lQP.wxXCkey=2
_2z(z,722,aRP,e,s,gg,lQP,'item','index','id')
_(bGP,oPP)
var a6P=_n('view')
_rz(z,a6P,'class',735,e,s,gg)
var t7P=_n('text')
_rz(z,t7P,'class',736,e,s,gg)
var e8P=_oz(z,737,e,s,gg)
_(t7P,e8P)
_(a6P,t7P)
var b9P=_mz(z,'button',['bindtap',738,'class',1],[],e,s,gg)
var o0P=_oz(z,740,e,s,gg)
_(b9P,o0P)
_(a6P,b9P)
_(bGP,a6P)
var xAQ=_n('view')
_rz(z,xAQ,'class',741,e,s,gg)
var oBQ=_oz(z,742,e,s,gg)
_(xAQ,oBQ)
_(bGP,xAQ)
var fCQ=_n('view')
_rz(z,fCQ,'class',743,e,s,gg)
var oFQ=_mz(z,'button',['bindtap',744,'class',1],[],e,s,gg)
var cGQ=_oz(z,746,e,s,gg)
_(oFQ,cGQ)
_(fCQ,oFQ)
var cDQ=_v()
_(fCQ,cDQ)
if(_oz(z,747,e,s,gg)){cDQ.wxVkey=1
var oHQ=_n('button')
_rz(z,oHQ,'bindtap',748,e,s,gg)
var lIQ=_oz(z,749,e,s,gg)
_(oHQ,lIQ)
_(cDQ,oHQ)
}
var hEQ=_v()
_(fCQ,hEQ)
if(_oz(z,750,e,s,gg)){hEQ.wxVkey=1
var aJQ=_mz(z,'button',['bindtap',751,'class',1],[],e,s,gg)
var tKQ=_oz(z,753,e,s,gg)
_(aJQ,tKQ)
_(hEQ,aJQ)
}
cDQ.wxXCkey=1
hEQ.wxXCkey=1
_(bGP,fCQ)
var eLQ=_n('view')
_rz(z,eLQ,'class',754,e,s,gg)
var bMQ=_n('text')
_rz(z,bMQ,'class',755,e,s,gg)
var oNQ=_oz(z,756,e,s,gg)
_(bMQ,oNQ)
_(eLQ,bMQ)
var xOQ=_n('text')
_rz(z,xOQ,'class',757,e,s,gg)
var oPQ=_oz(z,758,e,s,gg)
_(xOQ,oPQ)
_(eLQ,xOQ)
_(bGP,eLQ)
var oHP=_v()
_(bGP,oHP)
if(_oz(z,759,e,s,gg)){oHP.wxVkey=1
var fQQ=_n('view')
_rz(z,fQQ,'class',760,e,s,gg)
var cRQ=_oz(z,761,e,s,gg)
_(fQQ,cRQ)
_(oHP,fQQ)
}
var hSQ=_n('view')
_rz(z,hSQ,'class',762,e,s,gg)
var oTQ=_v()
_(hSQ,oTQ)
var cUQ=function(lWQ,oVQ,aXQ,gg){
var eZQ=_n('view')
_rz(z,eZQ,'class',765,lWQ,oVQ,gg)
var b1Q=_mz(z,'image',['mode',766,'src',1],[],lWQ,oVQ,gg)
_(eZQ,b1Q)
var o2Q=_n('text')
_rz(z,o2Q,'class',768,lWQ,oVQ,gg)
var x3Q=_oz(z,769,lWQ,oVQ,gg)
_(o2Q,x3Q)
_(eZQ,o2Q)
var o4Q=_mz(z,'button',['bindtap',770,'class',1,'data-index',2],[],lWQ,oVQ,gg)
var f5Q=_oz(z,773,lWQ,oVQ,gg)
_(o4Q,f5Q)
_(eZQ,o4Q)
_(aXQ,eZQ)
return aXQ
}
oTQ.wxXCkey=2
_2z(z,763,cUQ,e,s,gg,oTQ,'item','index','id')
_(bGP,hSQ)
var c6Q=_v()
_(bGP,c6Q)
var h7Q=function(c9Q,o8Q,o0Q,gg){
var aBR=_mz(z,'button',['bindtap',776,'class',1,'data-index',2],[],c9Q,o8Q,gg)
var tCR=_mz(z,'image',['mode',779,'src',1],[],c9Q,o8Q,gg)
_(aBR,tCR)
var eDR=_n('text')
_rz(z,eDR,'class',781,c9Q,o8Q,gg)
var bER=_oz(z,782,c9Q,o8Q,gg)
_(eDR,bER)
_(aBR,eDR)
var oFR=_n('text')
_rz(z,oFR,'class',783,c9Q,o8Q,gg)
var xGR=_oz(z,784,c9Q,o8Q,gg)
_(oFR,xGR)
_(aBR,oFR)
_(o0Q,aBR)
return o0Q
}
c6Q.wxXCkey=2
_2z(z,774,h7Q,e,s,gg,c6Q,'item','index','id')
var oHR=_n('view')
_rz(z,oHR,'class',785,e,s,gg)
var fIR=_oz(z,786,e,s,gg)
_(oHR,fIR)
_(bGP,oHR)
oHP.wxXCkey=1
_(h9O,bGP)
_(fE,h9O)
}
oB.wxXCkey=1
xC.wxXCkey=1
oD.wxXCkey=1
fE.wxXCkey=1
return r
}
e_[x[0]]={f:m0,j:[],i:[],ti:[],ic:[]}
d_[x[1]]={}
var m1=function(e,s,r,gg){
var z=gz$gwx_2()
var oLR=_n('view')
_rz(z,oLR,'class',0,e,s,gg)
var cMR=_mz(z,'view',['class',1,'style',1],[],e,s,gg)
var oNR=_n('view')
_rz(z,oNR,'class',3,e,s,gg)
var lOR=_oz(z,4,e,s,gg)
_(oNR,lOR)
var aPR=_n('view')
_rz(z,aPR,'class',5,e,s,gg)
_(oNR,aPR)
_(cMR,oNR)
var tQR=_mz(z,'button',['bindtap',6,'class',1],[],e,s,gg)
var eRR=_n('image')
_rz(z,eRR,'src',8,e,s,gg)
_(tQR,eRR)
var bSR=_oz(z,9,e,s,gg)
_(tQR,bSR)
_(cMR,tQR)
_(oLR,cMR)
var oTR=_mz(z,'scroll-view',['class',10,'enhanced',1,'scrollY',2,'showScrollbar',3],[],e,s,gg)
var xUR=_mz(z,'view',['class',14,'style',1],[],e,s,gg)
var cXR=_n('view')
_rz(z,cXR,'class',16,e,s,gg)
var hYR=_mz(z,'button',['bindtap',17,'class',1],[],e,s,gg)
var oZR=_mz(z,'image',['class',19,'src',1],[],e,s,gg)
_(hYR,oZR)
var c1R=_oz(z,21,e,s,gg)
_(hYR,c1R)
_(cXR,hYR)
var o2R=_mz(z,'button',['bindtap',22,'class',1,'data-compose',2],[],e,s,gg)
var l3R=_oz(z,25,e,s,gg)
_(o2R,l3R)
_(cXR,o2R)
var a4R=_mz(z,'button',['bindtap',26,'class',1],[],e,s,gg)
var t5R=_oz(z,28,e,s,gg)
_(a4R,t5R)
_(cXR,a4R)
_(xUR,cXR)
var e6R=_n('view')
_rz(z,e6R,'class',29,e,s,gg)
var b7R=_n('text')
_rz(z,b7R,'class',30,e,s,gg)
var o8R=_oz(z,31,e,s,gg)
_(b7R,o8R)
_(e6R,b7R)
var x9R=_mz(z,'button',['bindtap',32,'class',1,'data-compose',2],[],e,s,gg)
var o0R=_oz(z,35,e,s,gg)
_(x9R,o0R)
_(e6R,x9R)
_(xUR,e6R)
var fAS=_mz(z,'scroll-view',['class',36,'scrollX',1],[],e,s,gg)
var cBS=_n('view')
_rz(z,cBS,'class',38,e,s,gg)
var hCS=_v()
_(cBS,hCS)
var oDS=function(oFS,cES,lGS,gg){
var tIS=_n('view')
_rz(z,tIS,'class',41,oFS,cES,gg)
var eJS=_mz(z,'button',['bindtap',42,'data-example',1],[],oFS,cES,gg)
var bKS=_mz(z,'image',['mode',44,'src',1],[],oFS,cES,gg)
_(eJS,bKS)
_(tIS,eJS)
var oLS=_n('view')
_rz(z,oLS,'class',46,oFS,cES,gg)
var xMS=_n('text')
var oNS=_oz(z,47,oFS,cES,gg)
_(xMS,oNS)
_(oLS,xMS)
var fOS=_mz(z,'button',['bindtap',48,'class',1,'data-id',2],[],oFS,cES,gg)
var cPS=_oz(z,51,oFS,cES,gg)
_(fOS,cPS)
_(oLS,fOS)
_(tIS,oLS)
var hQS=_mz(z,'button',['bindtap',52,'class',1,'data-example',2],[],oFS,cES,gg)
var oRS=_oz(z,55,oFS,cES,gg)
_(hQS,oRS)
_(tIS,hQS)
_(lGS,tIS)
return lGS
}
hCS.wxXCkey=2
_2z(z,39,oDS,e,s,gg,hCS,'item','index','id')
_(fAS,cBS)
_(xUR,fAS)
var cSS=_mz(z,'swiper',['bindchange',56,'circular',1,'class',2,'duration',3,'style',4],[],e,s,gg)
var oTS=_v()
_(cSS,oTS)
var lUS=function(tWS,aVS,eXS,gg){
var oZS=_n('swiper-item')
var x1S=_mz(z,'button',['ariaLabel',63,'bindtap',1,'class',2,'data-feature',3],[],tWS,aVS,gg)
var o2S=_mz(z,'image',['class',67,'mode',1,'src',2],[],tWS,aVS,gg)
_(x1S,o2S)
var f3S=_n('view')
_rz(z,f3S,'class',70,tWS,aVS,gg)
_(x1S,f3S)
var c4S=_n('view')
_rz(z,c4S,'class',71,tWS,aVS,gg)
var h5S=_oz(z,72,tWS,aVS,gg)
_(c4S,h5S)
_(x1S,c4S)
var o6S=_n('view')
_rz(z,o6S,'class',73,tWS,aVS,gg)
var c7S=_n('view')
_rz(z,c7S,'class',74,tWS,aVS,gg)
var o8S=_oz(z,75,tWS,aVS,gg)
_(c7S,o8S)
_(o6S,c7S)
var l9S=_n('view')
_rz(z,l9S,'class',76,tWS,aVS,gg)
var a0S=_oz(z,77,tWS,aVS,gg)
_(l9S,a0S)
_(o6S,l9S)
_(x1S,o6S)
var tAT=_n('view')
_rz(z,tAT,'class',78,tWS,aVS,gg)
var eBT=_oz(z,79,tWS,aVS,gg)
_(tAT,eBT)
var bCT=_n('image')
_rz(z,bCT,'src',80,tWS,aVS,gg)
_(tAT,bCT)
_(x1S,tAT)
_(oZS,x1S)
_(eXS,oZS)
return eXS
}
oTS.wxXCkey=2
_2z(z,61,lUS,e,s,gg,oTS,'item','index','id')
_(xUR,cSS)
var oDT=_n('view')
_rz(z,oDT,'class',81,e,s,gg)
var xET=_v()
_(oDT,xET)
var oFT=function(cHT,fGT,hIT,gg){
var cKT=_n('view')
_rz(z,cKT,'class',84,cHT,fGT,gg)
_(hIT,cKT)
return hIT
}
xET.wxXCkey=2
_2z(z,82,oFT,e,s,gg,xET,'item','index','id')
_(xUR,oDT)
var oVR=_v()
_(xUR,oVR)
if(_oz(z,85,e,s,gg)){oVR.wxVkey=1
var oLT=_mz(z,'button',['bindtap',86,'class',1,'data-draft',2],[],e,s,gg)
var lMT=_mz(z,'image',['binderror',89,'class',1,'data-id',2,'src',3],[],e,s,gg)
_(oLT,lMT)
var aNT=_n('view')
_rz(z,aNT,'class',93,e,s,gg)
var tOT=_oz(z,94,e,s,gg)
_(aNT,tOT)
_(oLT,aNT)
var ePT=_n('image')
_rz(z,ePT,'src',95,e,s,gg)
_(oLT,ePT)
_(oVR,oLT)
}
var bQT=_n('view')
_rz(z,bQT,'class',96,e,s,gg)
var oRT=_n('view')
_rz(z,oRT,'class',97,e,s,gg)
var xST=_n('text')
_rz(z,xST,'class',98,e,s,gg)
var oTT=_oz(z,99,e,s,gg)
_(xST,oTT)
_(oRT,xST)
var fUT=_n('text')
_rz(z,fUT,'class',100,e,s,gg)
var cVT=_oz(z,101,e,s,gg)
_(fUT,cVT)
_(oRT,fUT)
_(bQT,oRT)
var hWT=_mz(z,'button',['bindtap',102,'class',1],[],e,s,gg)
var oXT=_n('image')
_rz(z,oXT,'src',104,e,s,gg)
_(hWT,oXT)
var cYT=_oz(z,105,e,s,gg)
_(hWT,cYT)
_(bQT,hWT)
_(xUR,bQT)
var oZT=_n('view')
_rz(z,oZT,'class',106,e,s,gg)
var l1T=_v()
_(oZT,l1T)
var a2T=function(e4T,t3T,b5T,gg){
var x7T=_mz(z,'button',['bindtap',109,'class',1,'data-index',2],[],e4T,t3T,gg)
var o8T=_oz(z,112,e4T,t3T,gg)
_(x7T,o8T)
_(b5T,x7T)
return b5T
}
l1T.wxXCkey=2
_2z(z,107,a2T,e,s,gg,l1T,'item','index','title')
_(xUR,oZT)
var fWR=_v()
_(xUR,fWR)
if(_oz(z,113,e,s,gg)){fWR.wxVkey=1
var f9T=_n('view')
_rz(z,f9T,'class',114,e,s,gg)
var c0T=_oz(z,115,e,s,gg)
_(f9T,c0T)
var hAU=_mz(z,'button',['bindtap',116,'class',1],[],e,s,gg)
var oBU=_oz(z,118,e,s,gg)
_(hAU,oBU)
_(f9T,hAU)
_(fWR,f9T)
}
var cCU=_n('view')
_rz(z,cCU,'class',119,e,s,gg)
var oDU=_v()
_(cCU,oDU)
var lEU=function(tGU,aFU,eHU,gg){
var oJU=_n('view')
_rz(z,oJU,'class',122,tGU,aFU,gg)
var xKU=_mz(z,'button',['ariaLabel',123,'bindtap',1,'class',2,'data-style',3],[],tGU,aFU,gg)
var oLU=_mz(z,'image',['class',127,'mode',1,'src',2],[],tGU,aFU,gg)
_(xKU,oLU)
_(oJU,xKU)
var fMU=_n('view')
_rz(z,fMU,'class',130,tGU,aFU,gg)
var cNU=_mz(z,'button',['bindtap',131,'class',1,'data-style',2],[],tGU,aFU,gg)
var hOU=_oz(z,134,tGU,aFU,gg)
_(cNU,hOU)
_(fMU,cNU)
var oPU=_mz(z,'button',['ariaLabel',135,'bindtap',1,'class',2,'data-id',3],[],tGU,aFU,gg)
var cQU=_n('image')
_rz(z,cQU,'src',139,tGU,aFU,gg)
_(oPU,cQU)
_(fMU,oPU)
_(oJU,fMU)
_(eHU,oJU)
return eHU
}
oDU.wxXCkey=2
_2z(z,120,lEU,e,s,gg,oDU,'item','index','id')
_(xUR,cCU)
oVR.wxXCkey=1
fWR.wxXCkey=1
_(oTR,xUR)
_(oLR,oTR)
_(r,oLR)
var hKR=_v()
_(r,hKR)
if(_oz(z,140,e,s,gg)){hKR.wxVkey=1
var oRU=_mz(z,'view',['class',141,'style',1],[],e,s,gg)
var aTU=_mz(z,'view',['class',143,'style',1],[],e,s,gg)
var tUU=_mz(z,'button',['ariaLabel',145,'bindtap',1,'class',2],[],e,s,gg)
var eVU=_n('image')
_rz(z,eVU,'src',148,e,s,gg)
_(tUU,eVU)
_(aTU,tUU)
var bWU=_n('text')
_rz(z,bWU,'class',149,e,s,gg)
var oXU=_oz(z,150,e,s,gg)
_(bWU,oXU)
_(aTU,bWU)
_(oRU,aTU)
var lSU=_v()
_(oRU,lSU)
if(_oz(z,151,e,s,gg)){lSU.wxVkey=1
var xYU=_n('view')
_rz(z,xYU,'class',152,e,s,gg)
var oZU=_n('image')
_rz(z,oZU,'src',153,e,s,gg)
_(xYU,oZU)
var f1U=_mz(z,'input',['bindinput',154,'class',1,'confirmType',2,'placeholder',3,'value',4],[],e,s,gg)
_(xYU,f1U)
_(lSU,xYU)
}
var c2U=_mz(z,'scroll-view',['class',159,'scrollY',1],[],e,s,gg)
var h3U=_mz(z,'view',['class',161,'style',1],[],e,s,gg)
var o4U=_v()
_(h3U,o4U)
if(_oz(z,163,e,s,gg)){o4U.wxVkey=1
var o6U=_n('view')
_rz(z,o6U,'class',164,e,s,gg)
var a8U=_oz(z,165,e,s,gg)
_(o6U,a8U)
var l7U=_v()
_(o6U,l7U)
if(_oz(z,166,e,s,gg)){l7U.wxVkey=1
var t9U=_mz(z,'button',['bindtap',167,'class',1],[],e,s,gg)
var e0U=_oz(z,169,e,s,gg)
_(t9U,e0U)
_(l7U,t9U)
}
l7U.wxXCkey=1
_(o4U,o6U)
}
var bAV=_v()
_(h3U,bAV)
var oBV=function(oDV,xCV,fEV,gg){
var hGV=_n('view')
_rz(z,hGV,'class',172,oDV,xCV,gg)
var oHV=_mz(z,'button',['bindtap',173,'class',1,'data-draft',2],[],oDV,xCV,gg)
var cIV=_mz(z,'image',['binderror',176,'class',1,'data-id',2,'src',3],[],oDV,xCV,gg)
_(oHV,cIV)
var oJV=_n('view')
_rz(z,oJV,'class',180,oDV,xCV,gg)
var lKV=_n('view')
_rz(z,lKV,'class',181,oDV,xCV,gg)
var aLV=_oz(z,182,oDV,xCV,gg)
_(lKV,aLV)
_(oJV,lKV)
var tMV=_n('view')
_rz(z,tMV,'class',183,oDV,xCV,gg)
var eNV=_oz(z,184,oDV,xCV,gg)
_(tMV,eNV)
_(oJV,tMV)
var bOV=_n('view')
_rz(z,bOV,'class',185,oDV,xCV,gg)
var oPV=_oz(z,186,oDV,xCV,gg)
_(bOV,oPV)
_(oJV,bOV)
_(oHV,oJV)
_(hGV,oHV)
var xQV=_mz(z,'button',['ariaLabel',187,'bindtap',1,'class',2,'data-id',3],[],oDV,xCV,gg)
var oRV=_n('image')
_rz(z,oRV,'src',191,oDV,xCV,gg)
_(xQV,oRV)
_(hGV,xQV)
_(fEV,hGV)
return fEV
}
bAV.wxXCkey=2
_2z(z,170,oBV,e,s,gg,bAV,'item','index','id')
var c5U=_v()
_(h3U,c5U)
if(_oz(z,192,e,s,gg)){c5U.wxVkey=1
var fSV=_n('view')
_rz(z,fSV,'class',193,e,s,gg)
var cTV=_oz(z,194,e,s,gg)
_(fSV,cTV)
_(c5U,fSV)
}
o4U.wxXCkey=1
c5U.wxXCkey=1
_(c2U,h3U)
_(oRU,c2U)
lSU.wxXCkey=1
_(hKR,oRU)
}
hKR.wxXCkey=1
return r
}
e_[x[1]]={f:m1,j:[],i:[],ti:[],ic:[]}
if(path&&e_[path]){
window.__wxml_comp_version__=0.02
return function(env,dd,global){$gwxc=0;var root={"tag":"wx-page"};root.children=[]
var main=e_[path].f
if (typeof global==="undefined")global={};global.f=$gdc(f_[path],"",1);
if(typeof(window.__webview_engine_version__)!='undefined'&&window.__webview_engine_version__+1e-6>=0.02+1e-6&&window.__mergeData__)
{
env=window.__mergeData__(env,dd);
}
try{
main(env,{},root,global);
_tsd(root)
if(typeof(window.__webview_engine_version__)=='undefined'|| window.__webview_engine_version__+1e-6<0.01+1e-6){return _ev(root);}
}catch(err){
console.log(err)
}
return root;
}
}
}
