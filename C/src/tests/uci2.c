/*
 * =====================================================================================
 *
 *       Filename:  uci2.c
 *
 *    Description:  
 *
 *        Version:  1.0
 *        Created:  20/03/26 15:41:05
 *       Revision:  none
 *       Compiler:  gcc
 *
 *         Author:  Domingo Savoretti (), esavoretti@gmail.com
 *   Organization:  
 *
 * =====================================================================================
 */

#include <sys/select.h>
#include <sys/time.h>
#include <unistd.h>
#include <stdio.h>

void monitorear_stockfish(int pipe_out_fd) {
    fd_set read_fds;
    struct timeval timeout;
    char buffer[1024];

    while (1) {
        // 1. Limpiar y configurar el conjunto de descriptores
        FD_ZERO(&read_fds);
        FD_SET(pipe_out_fd, &read_fds);

        // 2. Configurar el tiempo de espera (ej. 1 segundo)
        timeout.tv_sec = 1;
        timeout.tv_usec = 0;

        // 3. Llamar a select
        // El primer argumento es el descriptor más alto + 1
        int ready = select(pipe_out_fd + 1, &read_fds, NULL, NULL, &timeout);

        if (ready == -1) {
            perror("Error en select");
            break;
        } else if (ready == 0) {
            // No hay datos aún, puedes hacer otras tareas aquí
            printf("Esperando respuesta del motor...\n");
        } else {
            // El descriptor está listo para leer
            if (FD_ISSET(pipe_out_fd, &read_fds)) {
                ssize_t bytes = read(pipe_out_fd, buffer, sizeof(buffer) - 1);
                if (bytes > 0) {
                    buffer[bytes] = '\0';
                    printf("SF: %s", buffer);
                    
                    if (strstr(buffer, "bestmove")) {
                        printf("¡Movimiento detectado!\n");
                        break; // O procesar el siguiente turno
                    }
                }
            }
        }
    }
}

