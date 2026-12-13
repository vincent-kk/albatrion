#include <node_api.h>
#include <time.h>
static napi_value readcpu(napi_env e,napi_callback_info info){napi_value v;napi_create_double(e,(double)clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID),&v);return v;}
NAPI_MODULE_INIT(){napi_value f;napi_create_function(env,"threadCpuNs",NAPI_AUTO_LENGTH,readcpu,NULL,&f);return f;}
