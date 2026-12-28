#include "../C/src/common.h"
#include "../C/src/position.h"
#include "../C/src/moves.h"
#include "../C/src/game.h"

EM_JS(void, js_alert, (const char* str), {
  // This is actual JavaScript code
  console.log("JS received from Wasm: " + UTF8ToString(str));
  alert(UTF8ToString(str));
});

#ifdef __EMCC__
EMSCRIPTEN_KEEPALIVE
#endif
void greet() {
    char buffer[256] = {'\0'};
    sprintf(buffer, "This is Chess version %s\n", APP_VERSION);
    printf("%s\n", buffer);
    js_alert((char*)buffer);
}

