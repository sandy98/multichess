/*
 * =====================================================================================
 *
 *       Filename:  uci.c
 *
 *    Description:  
 *
 *        Version:  1.0
 *        Created:  20/03/26 14:42:55
 *       Revision:  none
 *       Compiler:  gcc
 *
 *         Author:  Domingo Savoretti (), esavoretti@gmail.com
 *   Organization:  
 *
 * =====================================================================================
 */

#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <string.h>

int main() {
    char moves_buffer[16384];
    memset(moves_buffer, 0, 16384);
    char mymove[12];
    memset(mymove, 0, 12);
    strcpy(moves_buffer, "position startpos moves d2d4 ");
    int pipe_in[2];  // Padre escribe, Stockfish lee
    int pipe_out[2]; // Stockfish escribe, Padre lee

    if (pipe(pipe_in) == -1 || pipe(pipe_out) == -1) {
        perror("Error en pipe");
        return 1;
    }

    pid_t pid = fork();

    if (pid == 0) { // Proceso HIJO (Stockfish)
        dup2(pipe_in[0], STDIN_FILENO);  // Redirigir stdin
        dup2(pipe_out[1], STDOUT_FILENO); // Redirigir stdout

        // Cerrar descriptores innecesarios
        close(pipe_in[1]);
        close(pipe_out[0]);

        execl("/usr/games/stockfish", "stockfish", NULL); 
        perror("Error al ejecutar Stockfish");
        exit(1);
    } else { // Proceso PADRE
        close(pipe_in[0]);
        close(pipe_out[1]);

        char buffer[1024];
        FILE *sf_in = fdopen(pipe_in[1], "w");
        FILE *sf_out = fdopen(pipe_out[0], "r");

        // 1. Inicializar UCI
        fprintf(sf_in, "uci\nisready\n");
        fflush(sf_in);

        // 2. Enviar jugada y pedir respuesta
        fprintf(sf_in, moves_buffer);
        fprintf(sf_in, "\nd\ngo movetime 1000\n");
        fflush(sf_in);

        // 3. Leer salida hasta encontrar "bestmove"
        while (fgets(buffer, sizeof(buffer), sf_out)) {
            if (strncmp(buffer, "bestmove", 8) == 0) {
                const char* response = strtok(&buffer[9], " ");
                printf("\n%s\n", response);
                strcat(moves_buffer, response);
                strcat(moves_buffer, " ");
		fprintf(sf_in, moves_buffer);
                fprintf(sf_in, "\nd\n");
                fflush(sf_in);
                printf("\nYour move: ");
                int read = fscanf(stdin, "%s", mymove);
		if (!read) break;
                if (mymove[0] == 'q') break;
                strcat(moves_buffer, mymove);
                strcat(moves_buffer, " ");
                fprintf(sf_in, moves_buffer);
                fprintf(sf_in, "\nd\n");
	        fprintf(sf_in, "\nd\ngo movetime 1000\n");
                fflush(sf_in);
            }
        }

        // Limpieza
        fprintf(sf_in, "quit\n");
        fclose(sf_in);
        fclose(sf_out);
    }

    return 0;
}

