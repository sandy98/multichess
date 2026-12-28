#!/usr/bin/env julia

include(joinpath(@__DIR__, "chesslib.jl"))
using .Chess

const DEFAULT_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

function print_status(g::Game)
    print_position(g)
    idx = length(g) - 1
    println("\n   $(san(g, idx)) / FEN after move $(idx): $(fen(g, idx))")
    if is_checkmate(g)
        println("\nCheckmate! $(result(g))\n")
    elseif is_stalemate(g)
        println("\nStalemate! $(result(g))\n")
    elseif is_draw(g)
        println("\nDraw! $(result(g))\n")
    elseif is_check(g)
        println("\nCheck! $(result(g))\n")
    else
        println("\n$(result(g))\n")
    end
end

function play_cli(initial_fen::Union{AbstractString, Nothing} = DEFAULT_FEN)
    print("\033[2J\033[H")
    println("Welcome to Julia Chess! (libchess v$(Chess.chessversion))")
    println("Commands: flip, fen, pgn, eco, resign, quit\n")

    g = Game(initial_fen)
    try
        print_status(g)
        while true
            print("Enter your move: ")
            flush(stdout)
            eof(stdin) && break
            cmd = strip(readline(stdin))
            isempty(cmd) && continue

            lower = lowercase(cmd)
            if lower == "quit" || lower == "exit"
                println("Exiting game.")
                break
            elseif lower == "flip"
                flip!(g)
                print_status(g)
            elseif lower == "fen"
                println(fen(g))
            elseif lower == "pgn"
                println(pgn(g))
            elseif lower == "eco"
                code = eco(g)
                println(isempty(code) ? "(no ECO match yet)" : "ECO: $(code)")
            elseif lower == "resign"
                resign!(g, active_color(g))
                println("Resigned. Result: $(result(g))")
                break
            else
                if !move!(g, cmd)
                    println("\nInvalid move: $(cmd)")
                else
                    print_status(g)
                    if is_defined(g)
                        println("Game over! Result: $(result(g))")
                        break
                    end
                end
            end
        end
    finally
        free!(g)
    end
end

if abspath(PROGRAM_FILE) == @__FILE__
    fen_arg = length(ARGS) >= 1 ? ARGS[1] : DEFAULT_FEN
    play_cli(fen_arg)
end
