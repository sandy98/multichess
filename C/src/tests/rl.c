/*
 * =====================================================================================
 *
 *       Filename:  rl.c
 *
 *    Description:  
 *
 *        Version:  1.0
 *        Created:  24/03/26 13:27:23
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
#include <string.h>
#include <readline/readline.h>
#include <readline/history.h>

int main(void) {
    char *line;
    using_history(); // Initialize history functionality

    while ((line = readline("Enter a command: ")) != NULL) {
        if (strcmp(line, "quit") == 0) {
            free(line);
            break;
        }

        if (line && *line) { // Check if line is not NULL and not empty
            add_history(line); // Add the line to the history
            printf("You entered: %s\n", line);
        }

        free(line); // Free the memory allocated by readline()
    }

    // Optional: write history to a file
    // write_history(".my_program_history");

    printf("Exiting program.\n");
    return 0;
}

