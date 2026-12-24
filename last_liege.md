# Last Liege

## Overview 
A 2d multi-player card fighting game.  It will run in a browser and talk to a server.  
I will play it on my LAN or use a cloudflare tunnel to share it outside my network.  

## Main modes
The game will involve setting up a deck of cards by choosing cards out of your collection of cards.  
You can have several stored decks pre-made and choose one for a game.  
There will need to be screens to view and manage the cards you have
Once you have chosen a deck you can play against an AI or another person.  
When a game finishes you can get some rewards: new cards, points... etc. 

## Game Play
 The game play involves taking turns to play a card or use an ability. 
 You need to put down resources, and then use those resources to play other cards that have a resource cost
 Once a resource is used it is tapped.  It becomes untapped after the round is over. 
 When neither player can take any more actions (turns), then the round is over and eachy player draws cards. 
 After both players have drawn cards between-round actions occur (poison, counters etc..)
 The king does not move
 
Resource Types:  fire, electricity, food, water, any
Card Types:  Resource, Creature, Effect, Enchantment, Instant

### Instants
cards labelled instant can be played at any time, even on other player's turns. 
Cards labeled "instant on-turn" can be played at any time, but only during your turn
Instants do not count as taking your turn. 

### Setup
 deal 10 cards to each player
 Each player's king has full HP
 
### Turn
 On each turn choose one action. Players take turns until they draw a card. 
 Actions:
  - Play a resource card.  It starts untapped
  - Play a creature adding it to the board, it must start adjacent to the king in an empty spot.  If there are no empty spots the creature cannot be played
    creatures start tapped (unless they have haste)
    pay the resource cost
  - Move and/or use a creature ability.  First move (optional), then use ability tapping the resources required by the ability
  - Add an enchantment to a creature, paying the cost
  - Attack with king : king can attack creatures adjacent 
  - Draw a card : this ends your turns for the round
   
### Round
 - The first person to draw a card will go first on the next round
 - If you have no resources tapped you can draw 3 cards
 - If you have 1-4 resources tapped you draw 2 cards
 - If you have 4+ resources tapped you draw 1 card

### Goal 
 - When the enemy king has no HP you win


## Card Layout (non-resource)
 The top right corner has the card type : Enchantment/Instant  or HP for creatures
 The top center has the card name
 The top left has the resource cost
 Card center has a graphic
 Below card center is the ability/benefit
 If instant follow directions
 If enchantment, then the ability listed becomes available to the creature at the cost listed (some are free, some enchantments are automatic and do not need to be used)
 if creature then the ability has a name, resource, effect eg.  Stab, 1-any, 2 any dmg
 A lightning zigzag is dmg
 lightning with a circle is resource
 If a resource cost has black (any) resource, then all the black must be the same type, unless there is a -mix- under it, then mixed types are allowed. 
 
 

# ---- Detailed Design ----
