import type { Asks, Lines } from './types';

export const lines: Lines = {
  "cold.in.1": { who: "biscuit", text: "The lights just went out behind us.", mood: "uneasy", place: "radio", cut: false },
  "cold.in.2": { who: "concierge", text: "This area is reserved, Miss Marr.", mood: "firm, polite", place: "hotel", cut: false },
  "cold.in.3": { who: "biscuit", text: "That means closed.", mood: "whispering", place: "radio", cut: false },
  "cold.listen.1": { who: "biscuit", text: "Something's humming, and it isn't me.", mood: "whispering", place: "radio", cut: false },
  "cold.listen.2": { who: "juno", text: "Then listen where it's coming from.", mood: "whispering", place: "radio", cut: false },
  "cold.tones.1": { who: "biscuit", text: "The lock plays four tones. Each one has a color and a shape. Shoot them in the same order.", mood: "enjoying it", place: "radio", cut: true, rank: "hint" },
  "cold.tones.good.1": { who: "biscuit", text: "Yes, like that. Keep going.", mood: "pleased", place: "radio", cut: true, rank: "hint" },
  "cold.tones.h1.1": { who: "biscuit", text: "Don't try to do it all at once. Watch which shape lights up first.", mood: "patient", place: "radio", cut: true, rank: "hint" },
  "cold.tones.h2.1": { who: "biscuit", text: "I'm writing the order on your glass. Read it from the left.", mood: "patient", place: "radio", cut: true, rank: "hint" },
  "cold.tones.h3.1": { who: "biscuit", text: "I hummed it to the lock. It wasn't picky.", mood: "modest", place: "radio", cut: true, rank: "hint" },
  "cold.lamps.1": { who: "biscuit", text: "The lamps come on when something moves.", mood: "whispering", place: "radio", cut: false },
  "cold.lamps.2": { who: "biscuit", text: "That one just came on, and it wasn't us.", mood: "whispering, smaller", place: "radio", cut: false },
  "cold.shark.1": { who: "juno", text: "Is that a shark?", mood: "stopping", place: "radio", cut: true, rank: "chat" },
  "cold.shark.2": { who: "concierge", text: "He is not on the menu, Miss Marr. Guests do ask.", mood: "discreet", place: "hotel", cut: true, rank: "chat" },
  "cold.shelves.1": { who: "juno", text: "Blankets, gone. Soup, gone. Medicine, gone.", mood: "reading the empty shelves", place: "radio", cut: false },
  "cold.shelves.2": { who: "biscuit", text: "Robbers?", mood: "alarmed", place: "radio", cut: false },
  "cold.shelves.3": { who: "juno", text: "Robbers don't sign for it.", mood: "finding the slip", place: "radio", cut: false },
  "cold.camp.1": { who: "juno", text: "Sixty-three bowls. Washed and stacked.", mood: "quiet", place: "radio", cut: false },
  "cold.camp.2": { who: "biscuit", text: "There's a drawing. I think it's a whale. Or it's the Concierge.", mood: "looking at the wall", place: "radio", cut: false },
  "cold.camp.3": { who: "juno", text: "They stopped here to get warm, and then went on down.", mood: "slowly", place: "radio", cut: false },
  "cold.camp.4": { who: "juno", text: "What kind of kidnapper packs blankets?", mood: "to herself", place: "radio", cut: false },
  "cold.bowl.1": { who: "biscuit", text: "There's one more bowl, in the oven. \"Tow pilot. Keep warm.\"", mood: "reading a card", place: "radio", cut: true, rank: "hint" },
  "cold.bowl.2": { who: "juno", text: "It is warm.", mood: "caught off guard", place: "radio", cut: true, rank: "hint" },
  "cold.bowl.3": { who: "concierge", text: "It has been warmed up nineteen times, Miss Marr. I cannot vouch for the carrots.", mood: "modest", place: "hotel", cut: true, rank: "hint" },
  "cold.pills.1": { who: "biscuit", text: "\"Mr. Osei, heart, one with breakfast. Mrs. Lindqvist, knee, two, and she will say she does not need them.\"", mood: "reading aloud", place: "radio", cut: false },
  "cold.pills.2": { who: "juno", text: "It knows them.", mood: "moved, confused", place: "radio", cut: false },
  "cold.out.1": { who: "concierge", text: "Do wrap up warm. It gets wet farther down.", mood: "caring, then catching itself", place: "hotel", cut: false },
  "cold.out.2": { who: "juno", text: "Wet?", mood: "quick", place: "radio", cut: false },
  "cold.out.3": { who: "concierge", text: "Fresh. I meant to say fresh.", mood: "too smooth", place: "hotel", cut: false },
  "cold.icecream.1": { who: "biscuit", text: "\"Ice cream, adults only.\"", mood: "reading", place: "radio", cut: true, rank: "chat" },
  "cold.icecream.2": { who: "juno", text: "Rum. Rum. Rum. Vanilla with rum.", mood: "checking one tub after another", place: "radio", cut: true, rank: "chat" },
  "cold.cream.1": { who: "biscuit", text: "It even put a cherry on top.", mood: "in awe", place: "radio", cut: true, rank: "chat" },
  "cold.cream.2": { who: "concierge", text: "Table nine ordered that eleven years ago. I shall let them know.", mood: "satisfied", place: "hotel", cut: true, rank: "chat" },
  "cold.snowmen.1": { who: "biscuit", text: "Somebody's built snowmen in here. One of them's very small.", mood: "puzzled", place: "radio", cut: true, rank: "chat" },
  "cold.snowmen.2": { who: "juno", text: "Porters don't build snowmen.", mood: "quiet, working it out", place: "radio", cut: true, rank: "chat" },
  "cold.orchestra.1": { who: "concierge", text: "Our orchestra practices in here. The bells are the only ones who are always in tune.", mood: "fond", place: "hotel", cut: true, rank: "chat" },
};

export const goals: Record<string, string> = {
  "cold.goal.in": "Find a way through the dark",
  "cold.goal.tones": "Play the four tones of the lock",
  "cold.goal.camp": "Look around the camp",
  "cold.goal.out": "Go farther down",
  "cold.goal.exit": "Find the way out",
};

export const asks: Asks = {
};
