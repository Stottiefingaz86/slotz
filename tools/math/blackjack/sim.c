/*
 * Blackjack house-edge simulator for the Slotzi rules:
 *   8 decks, fresh shuffle every hand; dealer stands on all 17s; dealer peeks (ace or ten up);
 *   blackjack 3:2; double any first two cards, also after a split; split once (no re-split);
 *   split aces take one card each; a split 21 is not a blackjack; no surrender; insurance never taken.
 * The player follows the published basic strategy for these rules (strategy() below), which is also
 * what the client's "hint" uses. Prints RTP, its standard error, outcome rates and the stake profile.
 *
 *   gcc -O3 -march=native -o sim sim.c && ./sim 400000000 1
 */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

static uint64_t s[4];
static inline uint64_t rotl(uint64_t x, int k) { return (x << k) | (x >> (64 - k)); }
static inline uint64_t nx(void) {
  uint64_t r = rotl(s[1] * 5, 7) * 9, t = s[1] << 17;
  s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3]; s[2] ^= t; s[3] = rotl(s[3], 45);
  return r;
}
static inline uint32_t below(uint32_t n) { return (uint32_t)(((nx() >> 32) * (uint64_t)n) >> 32); }

#define DECKS 8
#define NC (52 * DECKS)
static uint8_t shoe[NC];
static int pos;
/* value 1..10 (ace = 1) */
static inline int draw(void) {
  uint32_t j = pos + below(NC - pos);
  uint8_t c = shoe[j]; shoe[j] = shoe[pos]; shoe[pos] = c; pos++;
  return c;
}

typedef struct { int total; int soft; } Tot;
static inline Tot tot(const int *c, int n) {
  int t = 0, a = 0;
  for (int i = 0; i < n; i++) { t += c[i]; if (c[i] == 1) a = 1; }
  Tot r = { t, 0 };
  if (a && t + 10 <= 21) { r.total = t + 10; r.soft = 1; }
  return r;
}

enum { H, S, D, Ds, P };
/* up: 1..10 (1 = ace). canD: may double. canP: may split. */
static int strategy(const int *c, int n, int up, int canD, int canP) {
  int u = up == 1 ? 11 : up;
  if (canP && n == 2 && c[0] == c[1]) {
    int v = c[0];
    if (v == 1 || v == 8) return P;
    if (v == 9 && ((u >= 2 && u <= 6) || u == 8 || u == 9)) return P;
    if (v == 7 && u <= 7) return P;
    if (v == 6 && u <= 6) return P;
    if (v == 4 && (u == 5 || u == 6)) return P;
    if ((v == 2 || v == 3) && u <= 7) return P;
  }
  Tot t = tot(c, n);
  int a;
  if (t.soft) {
    int o = t.total - 11; /* the other card(s) */
    if (o >= 8) a = S;
    else if (o == 7) a = (u >= 3 && u <= 6) ? Ds : (u <= 8 ? S : H);
    else if (o == 6) a = (u >= 3 && u <= 6) ? D : H;
    else if (o == 4 || o == 5) a = (u >= 4 && u <= 6) ? D : H;
    else a = (u == 5 || u == 6) ? D : H; /* A2, A3 */
  } else {
    int x = t.total;
    if (x >= 17) a = S;
    else if (x >= 13) a = u <= 6 ? S : H;
    else if (x == 12) a = (u >= 4 && u <= 6) ? S : H;
    else if (x == 11) a = u <= 10 ? D : H;
    else if (x == 10) a = u <= 9 ? D : H;
    else if (x == 9) a = (u >= 3 && u <= 6) ? D : H;
    else a = H;
  }
  if (!canD) { if (a == D) a = H; else if (a == Ds) a = S; }
  else if (a == Ds) a = D;
  return a;
}

typedef struct { int c[12]; int n; int bet; int done; int aces; } Hand; /* bet in units of the main bet */

static void play(Hand *h, int up) {
  while (!h->done) {
    Tot t = tot(h->c, h->n);
    if (t.total >= 21) break;
    int a = strategy(h->c, h->n, up, h->n == 2, 0);
    if (a == S) break;
    if (a == D) { h->bet *= 2; h->c[h->n++] = draw(); break; }
    h->c[h->n++] = draw();
  }
}

int main(int argc, char **argv) {
  long long hands = argc > 1 ? atoll(argv[1]) : 100000000LL;
  uint64_t seed = argc > 2 ? strtoull(argv[2], 0, 10) : 1;
  for (int i = 0; i < 4; i++) { seed += 0x9E3779B97F4A7C15ULL; uint64_t z = seed; z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ULL; z = (z ^ (z >> 27)) * 0x94D049BB133111EBULL; s[i] = z ^ (z >> 31); }
  for (int i = 0; i < NC; i++) { int r = i % 13; shoe[i] = r >= 9 ? 10 : r + 1; }

  double ret = 0, ret2 = 0, staked = 0;
  long long win = 0, lose = 0, push = 0, pbj = 0, dbj = 0, splits = 0, doubles = 0, busts = 0, dbust = 0;
  double maxw = 0;
  for (long long k = 0; k < hands; k++) {
    pos = 0;
    int p0 = draw(), up = draw(), p1 = draw(), hole = draw();
    int pc[2] = { p0, p1 }, dc[12] = { up, hole }, dn = 2;
    int pBJ = tot(pc, 2).total == 21, dBJ = tot(dc, 2).total == 21;
    double r; /* net result in units of the main bet */
    double stake = 1;
    if (dBJ || pBJ) {
      if (dBJ && pBJ) { r = 0; push++; }
      else if (pBJ) { r = 1.5; win++; pbj++; }
      else { r = -1; lose++; dbj++; }
    } else {
      Hand hs[2]; int nh = 1;
      memset(hs, 0, sizeof hs);
      hs[0].c[0] = p0; hs[0].c[1] = p1; hs[0].n = 2; hs[0].bet = 1;
      if (strategy(pc, 2, up, 1, 1) == P) {
        splits++; nh = 2;
        hs[1] = hs[0];
        hs[0].n = 1; hs[1].c[0] = p1; hs[1].n = 1;
        hs[0].c[hs[0].n++] = draw(); hs[1].c[hs[1].n++] = draw();
        if (p0 == 1) { hs[0].done = hs[1].done = 1; }
        else { play(&hs[0], up); play(&hs[1], up); }
      } else {
        play(&hs[0], up);
      }
      int live = 0;
      for (int i = 0; i < nh; i++) { if (hs[i].bet == 2) doubles++; if (tot(hs[i].c, hs[i].n).total <= 21) live = 1; else busts++; }
      if (live) {
        while (1) { Tot t = tot(dc, dn); if (t.total >= 17) break; dc[dn++] = draw(); }
      }
      int dt = tot(dc, dn).total;
      if (live && dt > 21) dbust++;
      r = 0; stake = 0;
      int anyw = 0, anyl = 0;
      for (int i = 0; i < nh; i++) {
        int pt = tot(hs[i].c, hs[i].n).total, b = hs[i].bet;
        stake += b;
        if (pt > 21) { r -= b; anyl = 1; }
        else if (dt > 21 || pt > dt) { r += b; anyw = 1; }
        else if (pt < dt) { r -= b; anyl = 1; }
      }
      if (r > 0) win++; else if (r < 0) lose++; else push++;
      (void)anyw; (void)anyl;
    }
    ret += r; ret2 += r * r; staked += stake;
    if (r + stake > maxw) maxw = r + stake;
  }
  double m = ret / hands, sd = sqrt(ret2 / hands - m * m);
  printf("hands %lld\n", hands);
  printf("return per initial bet %.6f%%  (se %.6f%%)\n", 100 * (1 + m), 100 * sd / sqrt((double)hands));
  printf("return per unit staked %.6f%%\n", 100 * (1 + ret / staked));
  printf("sd per hand %.4f  avg stake %.5f\n", sd, staked / hands);
  printf("win %.5f lose %.5f push %.5f\n", (double)win / hands, (double)lose / hands, (double)push / hands);
  printf("player bj %.5f dealer bj %.5f split %.5f double(hands) %.5f player bust %.5f dealer bust %.5f\n",
         (double)pbj / hands, (double)dbj / hands, (double)splits / hands, (double)doubles / hands, (double)busts / hands, (double)dbust / hands);
  printf("max return x %.2f\n", maxw);
  return 0;
}
