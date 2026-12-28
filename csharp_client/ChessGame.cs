namespace MultiChess;

public sealed class ChessGame : IDisposable
{
    private IntPtr _game;
    public bool Flipped { get; set; }

    public static string LibraryVersion => ChessLib.BorrowCString(ChessLib.version());

    private ChessGame(IntPtr existingPtr)
    {
        if (existingPtr == IntPtr.Zero)
            throw new InvalidOperationException("Failed to initialize ChessGame (NULL pointer).");
        _game = existingPtr;
    }

    public ChessGame(string? fen = null)
        : this(ChessLib.init_game(fen))
    {
    }

    public static ChessGame? FromPgn(string pgn)
    {
        var ptr = ChessLib.from_pgn(pgn);
        return ptr == IntPtr.Zero ? null : new ChessGame(ptr);
    }

    public static ChessGame? LoadMoves(string moves)
    {
        var ptr = ChessLib.load_moves(moves);
        return ptr == IntPtr.Zero ? null : new ChessGame(ptr);
    }

    public void Free() => Dispose();

    public void Dispose()
    {
        if (_game != IntPtr.Zero)
        {
            ChessLib.free_game(_game);
            _game = IntPtr.Zero;
        }
        GC.SuppressFinalize(this);
    }

    ~ChessGame()
    {
        if (_game != IntPtr.Zero)
        {
            ChessLib.free_game(_game);
            _game = IntPtr.Zero;
        }
    }

    private IntPtr EnsureAlive()
    {
        if (_game == IntPtr.Zero)
            throw new ObjectDisposedException(nameof(ChessGame));
        return _game;
    }

    private int NormalizeIndex(int n)
    {
        int len = Length;
        if (len <= 0) return 0;
        return (n < 0 || n >= len) ? len - 1 : n;
    }

    public int Length => _game == IntPtr.Zero ? 0 : ChessLib.game_length(_game);
    public char ActiveColor => ActiveColorAt(-1);
    public string San => SanAt(-1);
    public string Fen => FenAt(-1);
    public string Pgn => _game == IntPtr.Zero ? "" : ChessLib.ConsumeCString(ChessLib.to_pgn(_game));
    public string Label => _game == IntPtr.Zero ? "" : ChessLib.ConsumeCString(ChessLib.game_label(_game));
    public string Result => _game == IntPtr.Zero ? "*" : ChessLib.BorrowCString(ChessLib.get_result_string(_game));
    public string Eco => _game == IntPtr.Zero ? "" : ChessLib.BorrowCString(ChessLib.classify_game(_game));

    public bool Check => _game != IntPtr.Zero && ChessLib.check(_game);
    public bool Checkmate => _game != IntPtr.Zero && ChessLib.checkmate(_game);
    public bool Stalemate => _game != IntPtr.Zero && ChessLib.stalemate(_game);
    public bool Draw => _game != IntPtr.Zero && ChessLib.is_draw(_game);
    public bool CanBeDraw => _game != IntPtr.Zero && ChessLib.can_be_draw(_game);
    public bool Defined => _game != IntPtr.Zero && ChessLib.is_defined(_game);
    public bool ThreefoldRepetition => _game != IntPtr.Zero && ChessLib.is_threefold_repetition(_game);
    public bool FivefoldRepetition => _game != IntPtr.Zero && ChessLib.is_fivefold_repetition(_game);
    public bool FiftyMovesRule => _game != IntPtr.Zero && ChessLib.is_50_moves_rule(_game);
    public bool SeventyfiveMovesRule => _game != IntPtr.Zero && ChessLib.is_75_moves_rule(_game);
    public bool LowMaterial => _game != IntPtr.Zero && ChessLib.lowmaterial(_game);

    public string Resigned
    {
        get
        {
            if (_game == IntPtr.Zero) return "";
            sbyte c = ChessLib.resigned(_game);
            return c == 0 ? "" : ((char)c).ToString();
        }
    }

    public string TimedOut
    {
        get
        {
            if (_game == IntPtr.Zero) return "";
            sbyte c = ChessLib.timedout(_game);
            return c == 0 ? "" : ((char)c).ToString();
        }
    }

    public void Flip() => Flipped = !Flipped;

    public bool Move(string san) => ChessLib.move(EnsureAlive(), san);

    public void Resign(char colour) => ChessLib.resign(EnsureAlive(), (sbyte)colour);

    public void ForfeitOnTime(char colour) => ChessLib.forfeit_on_time(EnsureAlive(), (sbyte)colour);

    public string GetHeader(string label) => ChessLib.BorrowCString(ChessLib.get_game_header(EnsureAlive(), label));

    public bool SetHeader(string label, string value) => ChessLib.set_game_header(EnsureAlive(), label, value);

    public IntPtr Position(int n = -1) => ChessLib.game_position(EnsureAlive(), (uint)NormalizeIndex(n));

    public int PossibleMovesCount(int n = -1) => ChessLib.possibleMovesCount(Position(n));

    public string FenAt(int n = -1) => ChessLib.ConsumeCString(ChessLib.fen_by_number(EnsureAlive(), NormalizeIndex(n)));

    public string SanAt(int n = -1) => ChessLib.BorrowCString(ChessLib.san_by_number(EnsureAlive(), NormalizeIndex(n)));

    public char ActiveColorAt(int n = -1)
    {
        sbyte c = ChessLib.activeColor_by_number(EnsureAlive(), NormalizeIndex(n));
        return c == 0 ? '\0' : (char)c;
    }

    public string SprintPosition(int n = -1)
    {
        var pos = Position(n);
        var ptr = Flipped ? ChessLib.sprintPositionFlipped(pos) : ChessLib.sprintPosition(pos);
        return ChessLib.ConsumeCString(ptr);
    }

    public void PrintPosition(int n = -1, bool withFen = true)
    {
        var ptr = EnsureAlive();
        int idx = NormalizeIndex(n);
        if (Flipped)
            ChessLib.printGamePositionFlipped(ptr, idx);
        else
            ChessLib.printGamePosition(ptr, idx);

        if (withFen)
            Console.WriteLine($"\n   {SanAt(idx)} / FEN after move {idx}: {FenAt(idx)}");
    }
}
