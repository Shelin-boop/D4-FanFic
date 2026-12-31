import type { Asks, Lines } from './types';

export const lines: Lines = {
  "orchard.in.1": { who: "concierge", text: "The Orchard. Everything you see here was going to be breakfast.", mood: "proud host", place: "hotel", cut: false },
  "orchard.in.2": { who: "biscuit", text: "Look at those tomatoes. I'd have given my left toaster for tomatoes like that.", mood: "longing", place: "radio", cut: false },
  "orchard.hedge.1": { who: "biscuit", text: "The hedge moved. There's one in the hedge!", mood: "startled", place: "radio", cut: false },
  "orchard.ignore.1": { who: "biscuit", text: "That one looked right at us and went back to its roses.", mood: "whispering", place: "radio", cut: false },
  "orchard.ignore.2": { who: "juno", text: "Maybe it's on a break.", mood: "amused", place: "radio", cut: false },
  "orchard.closer.1": { who: "biscuit", text: "And now it minds. What did we do?", mood: "hurt", place: "radio", cut: false },
  "orchard.closer.2": { who: "juno", text: "We went near the door.", mood: "thinking", place: "radio", cut: false },
  "orchard.closer.3": { who: "juno", text: "So we stay away from the doors when we can.", mood: "deciding", place: "radio", cut: false },
  "orchard.library.1": { who: "juno", text: "\"Grandmother's beans. Do not lose these.\"", mood: "reading a label", place: "radio", cut: true, rank: "chat" },
  "orchard.library.2": { who: "concierge", text: "We have not lost them.", mood: "quietly proud", place: "hotel", cut: true, rank: "chat" },
  "orchard.crest.1": { who: "biscuit", text: "Somebody cut up a hedge and hung it in the air. There has to be a spot where it makes sense.", mood: "tilting its head", place: "radio", cut: true, rank: "hint" },
  "orchard.crest.good.1": { who: "biscuit", text: "Nearly. It's starting to look like something.", mood: "excited", place: "radio", cut: true, rank: "hint" },
  "orchard.crest.h1.1": { who: "biscuit", text: "Fly around it slowly. It only works from one side.", mood: "patient", place: "radio", cut: true, rank: "hint" },
  "orchard.crest.h2.1": { who: "biscuit", text: "Try it from the bench. Somebody sat there to look at it.", mood: "patient", place: "radio", cut: true, rank: "hint" },
  "orchard.crest.h3.1": { who: "biscuit", text: "It's a bell. I've told the door it's a bell, and it believed me.", mood: "sure of itself", place: "radio", cut: true, rank: "hint" },
  "orchard.shirt.1": { who: "biscuit", text: "Another hedge in pieces. It isn't a bell this time. I asked.", mood: "pleased to help", place: "radio", cut: true, rank: "hint" },
  "orchard.shirt.2": { who: "juno", text: "You asked the hedge?", mood: "dry", place: "radio", cut: true, rank: "hint" },
  "orchard.last.1": { who: "concierge", text: "The door to the Laundry is reserved. I would take it as a kindness if you left it.", mood: "asking a real favor", place: "hotel", cut: false },
  "orchard.last.2": { who: "juno", text: "Sixty-three people. Where are they?", mood: "losing patience", place: "radio", cut: false },
  "orchard.last.3": { who: "concierge", text: "Resting, Miss Marr. You have my word.", mood: "sincere", place: "hotel", cut: false },
  "orchard.out.1": { who: "biscuit", text: "The floor's wet.", mood: "puzzled", place: "radio", cut: false },
  "orchard.out.2": { who: "concierge", text: "The sprinklers.", mood: "quick", place: "hotel", cut: false },
  "orchard.out.3": { who: "biscuit", text: "The sprinklers are on the ceiling.", mood: "looking up", place: "radio", cut: false },
  "orchard.sun.1": { who: "biscuit", text: "You shot the sun.", mood: "shocked", place: "radio", cut: true, rank: "chat" },
  "orchard.sun.2": { who: "juno", text: "It was in the way.", mood: "caught", place: "radio", cut: true, rank: "chat" },
  "orchard.sun.3": { who: "concierge", text: "It comes back, Miss Marr. It always has.", mood: "unshaken", place: "hotel", cut: true, rank: "chat" },
  "orchard.apple.1": { who: "biscuit", text: "They float. I didn't know apples float.", mood: "delighted", place: "radio", cut: true, rank: "chat" },
  "orchard.apple.2": { who: "juno", text: "We're here for sixty-three people, Biscuit.", mood: "businesslike", place: "radio", cut: true, rank: "chat" },
  "orchard.apple.3": { who: "biscuit", text: "I know. But they float.", mood: "still looking", place: "radio", cut: true, rank: "chat" },
};

export const goals: Record<string, string> = {
  "orchard.goal.in": "Find a way through the gardens",
  "orchard.goal.doors": "Get past the gardeners, with or without a fight",
  "orchard.goal.crest": "Find the spot where the floating hedge makes sense",
  "orchard.goal.last": "Open the door to the Laundry",
  "orchard.goal.exit": "Find the way out",
};

export const asks: Asks = {
};
