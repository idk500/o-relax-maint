package w3;

/** COMPILE-TIME STUB ONLY (javac classpath; never dexed). Player interface of the listen
 *  page: the page hands a Surface to play() and the implementation draws video frames on it.
 *  The nested callback interface is really w3.d$b, so every parameter of the media-kind
 *  enum must be spelled w3.b — the simple name "b" resolves to the nested interface here. */
public interface d {
    interface b {
        void a();
    }

    void a(w3.b kind, float volume);

    /** play(kind, request, callback, tag, volume) — request carries the Uri and the Surface. */
    void b(w3.b kind, y3.b request, d.b callback, String tag, float volume);

    boolean c(w3.b kind);

    void d(w3.b kind, String pauseTag);

    void e(w3.b kind);

    void f(w3.b kind, boolean looping);

    void g(w3.b kind, String stopTag);

    void h(boolean looping);
}
