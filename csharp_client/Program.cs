using MultiChess;

if (args.Length > 0 && args[0] == "--test")
{
    RunSelfTest();
    return;
}

string fen = args.Length > 0 ? args[0] : ChessLib.DefaultFen;

Console.WriteLine($"Welcome to C# Chess! (libchess v{ChessGame.LibraryVersion})");
Console.WriteLine("Commands: flip, fen, pgn, eco, resign, quit\n");

using var game = new ChessGame(fen);
PrintStatus(game);

while (true)
{
    Console.Write("Enter your move: ");
    string? line = Console.ReadLine();
    if (line is null) break;

    string cmd = line.Trim();
    if (cmd.Length == 0) continue;

    switch (cmd.ToLowerInvariant())
    {
        case "quit":
        case "exit":
            Console.WriteLine("Exiting game.");
            return;
        case "flip":
            game.Flip();
            PrintStatus(game);
            break;
        case "fen":
            Console.WriteLine(game.Fen);
            break;
        case "pgn":
            Console.WriteLine(game.Pgn);
            break;
        case "eco":
            string eco = game.Eco;
            Console.WriteLine(eco.Length == 0 ? "(no ECO match yet)" : $"ECO: {eco}");
            break;
        case "resign":
            game.Resign(game.ActiveColor);
            Console.WriteLine($"Resigned. Result: {game.Result}");
            return;
        default:
            if (!game.Move(cmd))
            {
                Console.WriteLine($"Invalid move: {cmd}");
            }
            else
            {
                PrintStatus(game);
                if (game.Defined)
                {
                    Console.WriteLine($"Game over! Result: {game.Result}");
                    return;
                }
            }
            break;
    }
}

static void PrintStatus(ChessGame game)
{
    game.PrintPosition();
    if (game.Checkmate)
        Console.WriteLine($"\nCheckmate! {game.Result}\n");
    else if (game.Stalemate)
        Console.WriteLine($"\nStalemate! {game.Result}\n");
    else if (game.Draw)
        Console.WriteLine($"\nDraw! {game.Result}\n");
    else if (game.Check)
        Console.WriteLine($"\nCheck! {game.Result}\n");
    else
        Console.WriteLine($"\n{game.Result}\n");
}

static void RunSelfTest()
{
    using var g = new ChessGame();
    if (g.Length != 1 || g.ActiveColor != 'w' || g.Result != "*" || g.Defined)
        throw new Exception("Initial state mismatch");

    foreach (var m in new[] { "e4", "e5", "Nf3", "Nc6", "Bb5" })
    {
        if (!g.Move(m)) throw new Exception($"Failed move {m}");
    }

    if (g.Length != 6 || g.San != "Bb5" || g.ActiveColor != 'b' || g.Eco != "C60")
        throw new Exception($"Ruy Lopez state mismatch: len={g.Length}, san={g.San}, eco={g.Eco}");

    g.SetHeader("White", "Morphy");
    if (g.GetHeader("White") != "Morphy" || !g.Label.Contains("Morphy"))
        throw new Exception("Header/Label mismatch");

    Console.WriteLine($"CSHARP OK: v={ChessGame.LibraryVersion} eco={g.Eco} moves={g.PossibleMovesCount()} label={g.Label}");

    g.Resign('b');
    if (g.Resigned != "b" || !g.Defined || g.Result != "1-0")
        throw new Exception("Resign mismatch");

    using var g2 = ChessGame.LoadMoves("e4 c5 Nf3 d6") ?? throw new Exception("LoadMoves failed");
    if (g2.Length != 5 || g2.San != "d6" || g2.Eco != "B50")
        throw new Exception("LoadMoves state mismatch");
}
