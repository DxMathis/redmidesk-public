using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Automation;

public static class SpotifyControl {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr window, int command);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out NativePoint point);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] static extern void mouse_event(uint flags, uint x, uint y, int data, UIntPtr extra);
    [StructLayout(LayoutKind.Sequential)] struct NativePoint { public int X, Y; }

    static readonly Regex PlaylistName = new Regex(@"^(.*?)(?: Angeheftet| Pinned)? Playlist\s+•\s+.+$");
    static readonly Regex GermanTrack = new Regex(@"^(.+) von (.+) (abspielen|pausieren|wiedergeben)$", RegexOptions.IgnoreCase);
    static readonly Regex EnglishTrack = new Regex(@"^(Play|Pause) (.+) by (.+)$", RegexOptions.IgnoreCase);
    static IntPtr window;
    static AutomationElement app;

    sealed class Track {
        public int index { get; set; }
        public string title { get; set; }
        public string artist { get; set; }
        public bool playing { get; set; }
        internal AutomationElement button;
    }
    sealed class PlayerState {
        public bool connected { get; set; }
        public string title { get; set; }
        public string artist { get; set; }
        public bool playing { get; set; }
    }

    static IEnumerable<AutomationElement> Find(AutomationElement root, ControlType type) {
        return root.FindAll(TreeScope.Descendants, new PropertyCondition(AutomationElement.ControlTypeProperty, type)).Cast<AutomationElement>();
    }

    static AutomationElement Named(AutomationElement root, params string[] names) {
        return root.FindFirst(TreeScope.Descendants, new OrCondition(names.Select(name =>
            (Condition)new PropertyCondition(AutomationElement.NameProperty, name)).ToArray()));
    }

    static AutomationElement Document() {
        var document=app.FindFirst(TreeScope.Descendants,new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Document));
        if(document==null)throw new InvalidOperationException("Öffne Spotify am PC und klicke einmal in das Hauptfenster.");
        return document;
    }

    static AutomationElement Library() {
        var library=Named(Document(),"Bibliothek","Your Library","Library");
        if(library!=null&&library.Current.ControlType==ControlType.DataGrid)return library;
        library=Find(Document(),ControlType.DataGrid).FirstOrDefault(grid=>new[]{"Bibliothek","Your Library","Library"}.Contains(grid.Current.Name));
        if(library==null)throw new InvalidOperationException("Öffne „Deine Bibliothek“ in Spotify.");
        return library;
    }

    static AutomationElement Playlist(string name) {
        return Document().FindFirst(TreeScope.Descendants,new AndCondition(
            new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.DataGrid),
            new PropertyCondition(AutomationElement.NameProperty,name)
        ));
    }

    static AutomationElement[] PlaylistButtons() {
        return Find(Library(),ControlType.Button).Where(button=>PlaylistName.IsMatch(button.Current.Name)).ToArray();
    }

    static void Invoke(AutomationElement button) {
        object pattern;
        if(button==null||!button.Current.IsEnabled)throw new InvalidOperationException("Spotify zeigt die Aktion gerade nicht an.");
        if(button.TryGetCurrentPattern(InvokePattern.Pattern,out pattern)) {
            ((InvokePattern)pattern).Invoke();
            return;
        }
        throw new InvalidOperationException("Spotify stellt diese Schaltfläche nicht zur Steuerung bereit.");
    }

    static AutomationElement OpenPlaylist(string key) {
        Match match=PlaylistName.Match(key);
        if(!match.Success)throw new ArgumentException("Ungültige Spotify-Playlist.");
        string name=match.Groups[1].Value;
        var grid=Playlist(name);
        if(grid!=null)return grid;
        Invoke(PlaylistButtons().FirstOrDefault(button=>button.Current.Name==key));
        for(int wait=0;wait<16;wait++){
            Thread.Sleep(125);
            grid=Playlist(name);
            if(grid!=null)return grid;
        }
        throw new InvalidOperationException("Die Playlist wurde in Spotify noch nicht geladen. Versuch es erneut.");
    }

    static List<Track> Tracks(AutomationElement grid) {
        var tracks=new List<Track>();
        foreach(var row in Find(grid,ControlType.DataItem)) {
            var firstCell=TreeWalker.ControlViewWalker.GetFirstChild(row);
            if(firstCell==null)continue;
            var button=firstCell.FindFirst(TreeScope.Descendants,new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Button));
            if(button==null)continue;
            string label=button.Current.Name;
            var german=GermanTrack.Match(label);
            var english=EnglishTrack.Match(label);
            if(!german.Success&&!english.Success)continue;
            object pattern;
            int index=firstCell.TryGetCurrentPattern(GridItemPattern.Pattern,out pattern)?((GridItemPattern)pattern).Current.Row:-1;
            tracks.Add(new Track {
                index=index,
                title=german.Success?german.Groups[1].Value:english.Groups[2].Value,
                artist=german.Success?german.Groups[2].Value:english.Groups[3].Value,
                playing=german.Success?german.Groups[3].Value.Equals("pausieren",StringComparison.OrdinalIgnoreCase):english.Groups[1].Value.Equals("pause",StringComparison.OrdinalIgnoreCase),
                button=button
            });
        }
        return tracks;
    }

    static ScrollPattern Scroller(AutomationElement grid) {
        for(var item=grid;item!=null&&!item.Equals(app);item=TreeWalker.RawViewWalker.GetParent(item)){
            object pattern;
            if(item.TryGetCurrentPattern(ScrollPattern.Pattern,out pattern)&&((ScrollPattern)pattern).Current.VerticallyScrollable)return (ScrollPattern)pattern;
        }
        return null;
    }

    static bool Scroll(AutomationElement grid, bool beginning) {
        var scroll=Scroller(grid);
        if(scroll!=null){
            if(!beginning&&scroll.Current.VerticalScrollPercent>=99.9)return false;
            if(beginning)scroll.SetScrollPercent(ScrollPattern.NoScroll,0);
            else scroll.Scroll(ScrollAmount.NoAmount,ScrollAmount.LargeIncrement);
        }else{
            if(IsIconic(window))ShowWindowAsync(window,9);
            var prior=GetForegroundWindow();
            if(prior!=window&&!SetForegroundWindow(window))throw new InvalidOperationException("Öffne Spotify am PC, damit RedmiDesk weitere Titel laden kann.");
            try{
                Rect rect=grid.Current.BoundingRectangle;
                rect.Intersect(app.Current.BoundingRectangle);
                if(rect.IsEmpty||rect.Height<40)throw new InvalidOperationException("Die Spotify-Playlist ist am PC nicht sichtbar.");
                NativePoint cursor;
                if(!GetCursorPos(out cursor))return false;
                try{
                    SetCursorPos((int)(rect.X+rect.Width/2),(int)(rect.Y+Math.Min(120,rect.Height/2)));
                    mouse_event(0x0800,0,0,beginning?12000:-360,UIntPtr.Zero);
                    Thread.Sleep(220);
                }finally{SetCursorPos(cursor.X,cursor.Y);}
            }finally{if(prior!=IntPtr.Zero&&prior!=window&&GetForegroundWindow()==window)SetForegroundWindow(prior);}
        }
        Thread.Sleep(190);
        return true;
    }

    static PlayerState Status() {
        var document=Document();
        var player=Named(document,"Player-Steuerung","Player controls","Player Controls");
        var play=player==null?null:Named(player,"Play","Pause","Wiedergabe","Pausieren");
        var now=Find(document,ControlType.Group).FirstOrDefault(item=>
            item.Current.Name.StartsWith("Aktueller Titel:")||item.Current.Name.StartsWith("Now playing:",StringComparison.OrdinalIgnoreCase));
        string title="",artist="";
        if(now!=null){
            var links=Find(now,ControlType.Hyperlink).Select(link=>link.Current.Name).Where(name=>name.Length>0).ToArray();
            if(links.Length>0){title=links[0];artist=string.Join(", ",links.Skip(1).ToArray());}
        }
        return new PlayerState {connected=true,title=title,artist=artist,playing=play!=null&&new[]{"Pause","Pausieren"}.Contains(play.Current.Name)};
    }

    static string Decode(string value) {return Encoding.UTF8.GetString(Convert.FromBase64String(value));}
    static double Position(string value) {
        double position;
        return double.TryParse(Decode(value),System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out position)?position:-1;
    }
    static void SeekPage(AutomationElement grid,double position) {
        var scroll=Scroller(grid);
        if(scroll==null||position<0||position>100||Math.Abs(scroll.Current.VerticalScrollPercent-position)<0.2)return;
        scroll.SetScrollPercent(ScrollPattern.NoScroll,position);
        Thread.Sleep(220);
    }
    static int LastIndex(List<Track> tracks) {return tracks.Count==0?-1:tracks[tracks.Count-1].index;}
    static bool SamePage(List<Track> first,List<Track> second) {
        return first.Select(track=>new {track.index,track.title,track.artist}).SequenceEqual(second.Select(track=>new {track.index,track.title,track.artist}));
    }

    static object Execute(string[] args) {
        string action=args[0];
        if(action=="status")return Status();
        if(action=="library")return new {playlists=PlaylistButtons().Select(button=>new{key=button.Current.Name,name=PlaylistName.Match(button.Current.Name).Groups[1].Value}).Distinct().ToArray()};
        if(action=="toggle"||action=="previous"||action=="next"){
            var player=Named(Document(),"Player-Steuerung","Player controls","Player Controls");
            if(player==null)throw new InvalidOperationException("Spotify zeigt gerade keine Player-Steuerung an.");
            var button=action=="toggle"?Named(player,"Play","Pause","Wiedergabe","Pausieren"):
                action=="previous"?Named(player,"Zurück","Previous"):Named(player,"Weiter","Next");
            Invoke(button);
            return new {ok=true};
        }
        var grid=OpenPlaylist(Decode(args[1]));
        if(action=="tracks"||action=="more"){
            if(action=="more"&&args.Length>2)SeekPage(grid,Position(args[2]));
            var tracks=Tracks(grid);
            var before=tracks;
            if(action=="tracks"&&tracks.Count>0&&tracks[0].index>1&&Scroll(grid,true))tracks=Tracks(grid);
            if(action=="more"){
                for(int step=0;step<4&&Scroll(grid,false);step++){
                    tracks=Tracks(grid);
                    if(LastIndex(tracks)>LastIndex(before)||!SamePage(tracks,before))break;
                }
            }
            var scroll=Scroller(grid);
            bool hasMore=scroll!=null?scroll.Current.VerticalScrollPercent<99.9:
                tracks.Count>0&&(action!="more"||!SamePage(tracks,before));
            return new {tracks=tracks,hasMore=hasMore,position=scroll==null?-1:scroll.Current.VerticalScrollPercent};
        }
        if(action=="play"){
            string title=Decode(args[2]),artist=Decode(args[3]);
            int index;
            if(!int.TryParse(Decode(args[4]),out index))index=-1;
            Func<Track,bool> matches=track=>(index<0||track.index==index)&&track.title==title&&track.artist==artist;
            var match=Tracks(grid).FirstOrDefault(matches);
            if(match==null){
                SeekPage(grid,Position(args[5]));
                match=Tracks(grid).FirstOrDefault(matches);
            }
            if(match==null){
                Scroll(grid,true);
                int samePages=0;
                for(int page=0;page<80;page++){
                    var list=Tracks(grid);
                    match=list.FirstOrDefault(matches);
                    if(match!=null||!Scroll(grid,false))break;
                    var following=Tracks(grid);
                    samePages=SamePage(list,following)?samePages+1:0;
                    if(samePages>=4)break;
                }
            }
            if(match==null)throw new InvalidOperationException("Titel nicht gefunden. Lade die Playlist erneut.");
            var current=Status();
            if(current.playing&&current.title==title&&current.artist==artist)return new {ok=true};
            if(!match.playing)Invoke(match.button);
            for(int wait=0;wait<12;wait++){
                Thread.Sleep(140);
                current=Status();
                if(current.playing&&current.title==title)return new {ok=true};
            }
            throw new InvalidOperationException("Spotify hat die Wiedergabe nicht bestätigt. Prüfe den Player am PC.");
        }
        throw new ArgumentException("Unbekannter Spotify-Befehl.");
    }

    [MTAThread]
    public static void Main(string[] args) {
        Console.OutputEncoding=new UTF8Encoding(false);
        var json=new JavaScriptSerializer();
        try{
            SetProcessDPIAware();
            window=Process.GetProcessesByName("Spotify").Select(process=>process.MainWindowHandle).FirstOrDefault(handle=>handle!=IntPtr.Zero);
            if(window==IntPtr.Zero)throw new InvalidOperationException("Öffne die Spotify-App am PC.");
            app=AutomationElement.FromHandle(window);
            var previous=GetForegroundWindow();
            try{Console.WriteLine(json.Serialize(Execute(args)));}
            finally{
                if(previous!=IntPtr.Zero&&previous!=window&&GetForegroundWindow()==window)SetForegroundWindow(previous);
            }
        }catch(Exception error){
            Console.WriteLine(json.Serialize(new {error=error.Message}));
            Environment.ExitCode=1;
        }
    }
}
