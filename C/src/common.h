#ifndef COMMON_H
#define COMMON_H

#ifndef _GNU_SOURCE
#define _GNU_SOURCE
#endif

#ifndef BITBOARD
typedef unsigned long long BITBOARD;
#endif

#ifndef APP_VERSION
#define APP_VERSION "0.1"
#endif

#include <stdlib.h>
#include <stdio.h>
#include <ctype.h>
#include <memory.h>
#include <string.h>
#include <math.h>
#include <stdbool.h>
#include <stdint.h>
#include <time.h>
#include <regex.h>

#ifdef __EMCC__
#include <emscripten.h>
#endif

#endif
