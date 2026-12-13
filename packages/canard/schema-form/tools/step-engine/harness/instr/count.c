#include <node_api.h>
#include <stdint.h>
extern int thread_selfcounts(int,void*,size_t);
static napi_value readcount(napi_env e,napi_callback_info info){
 uint64_t c[2]={0}; napi_value v;
 if(thread_selfcounts(1,c,sizeof(c))) {napi_throw_error(e,0,"counter unavailable");return NULL;}
 napi_create_double(e,(double)c[0],&v);return v;
}
NAPI_MODULE_INIT(){napi_value f;napi_create_function(env,"instructions",NAPI_AUTO_LENGTH,readcount,NULL,&f);return f;}
