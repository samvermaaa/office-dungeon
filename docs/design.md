# Office Dungeon: the design

**Why:** a take-home for Sowaka. Colleagues play together on their phones during a break, and the whole office can play as a tournament.

## The game
Join with a code, pick a character, and shoot magic at the others. Left thumb moves, right thumb aims and shoots.

- **Last One Standing.** Random teams, no coming back. The winning team is split into two new teams, again and again. When three or fewer are left they fight each other, and one person wins. 12 players: 6 v 6, then 3 v 3, then the last 3.
- **Most Knockouts.** Everyone against everyone for 3 minutes. You are back 3 seconds after you fall. Most knockouts wins.

A small map shows your team as green dots and opponents as red dots.

## The tournament
More than 12 players are split into arenas of nearly equal size. The best of every arena meet in a final. It is the same code for 3 players and for 60.

## Not in this version
Accounts, saved history, chat, and characters with different powers. The look of a character never changes the odds.

## Approaches considered
1. **One server process per event, players in its memory (chosen).** Simple to follow, quick, and the server decides every hit. It must not be spread over machines, so on Vercel each event gets one Sandbox.
2. **Ordinary Vercel Functions with a shared store.** Two players in one match may land on different machines, so every movement would have to go through the store.
3. **One player's phone acts as the server.** Free, but that player could cheat, and the game ends if they leave.

## Rules the code must keep
- The server decides movement, hits and scores. A phone only sends which way the thumbs point.
- Losing the connection never loses your place. The same phone gets the same player back.
- Every match ends: a closing ring makes sure of it.
- Teams of different size get the same number of hearts in total, as nearly as whole hearts allow.
