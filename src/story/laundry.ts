import type { Asks, Lines } from './types';

export const lines: Lines = {
  "laundry.in.1": { who: "concierge", text: "You have reached the Laundry. Guests do not normally come down here.", mood: "mild surprise", place: "hotel", cut: false },
  "laundry.in.2": { who: "biscuit", text: "It smells of soap. Or something's burning. I only have the one sensor.", mood: "sniffing, unsure", place: "radio", cut: false },
  "laundry.sign.1": { who: "biscuit", text: "\"Words we do not use in front of guests. Broken. Closed. Leak. Flood. No.\"", mood: "reading aloud", place: "radio", cut: false },
  "laundry.sign.2": { who: "juno", text: "So what does it say when something's closed?", mood: "puzzled", place: "radio", cut: false },
  "laundry.sign.3": { who: "biscuit", text: "\"Reserved,\" I think.", mood: "thinking", place: "radio", cut: false },
  "laundry.bellhops.1": { who: "concierge", text: "The bellhops are new. They are very keen.", mood: "indulgent", place: "hotel", cut: false },
  "laundry.bellhops.2": { who: "biscuit", text: "They take turns. Watch which one moves first.", mood: "quick", place: "radio", cut: false },
  "laundry.doors.1": { who: "biscuit", text: "They've stopped. We're away from the door, and they've stopped.", mood: "surprised", place: "radio", cut: false },
  "laundry.doors.2": { who: "juno", text: "They don't care about us. They want the door shut.", mood: "slowly", place: "radio", cut: false },
  "laundry.kite.1": { who: "biscuit", text: "That's a Kite. It's a rocket with a camera in the nose, and you steer it yourself.", mood: "excited", place: "radio", cut: false },
  "laundry.pipes.1": { who: "biscuit", text: "The valve we need is behind that wall. The Kite fits through the pipe, and we don't.", mood: "explaining", place: "radio", cut: true, rank: "hint" },
  "laundry.pipes.2": { who: "biscuit", text: "Follow the lamps. If it crashes, we send another one.", mood: "easygoing", place: "radio", cut: true, rank: "hint" },
  "laundry.pipes.good.1": { who: "biscuit", text: "Halfway. Nice and easy.", mood: "holding its breath", place: "radio", cut: true, rank: "hint" },
  "laundry.pipes.h1.1": { who: "biscuit", text: "Small movements. It turns faster than you think.", mood: "patient", place: "radio", cut: true, rank: "hint" },
  "laundry.pipes.h2.1": { who: "biscuit", text: "At every fork, take the pipe with the lamps on.", mood: "patient", place: "radio", cut: true, rank: "hint" },
  "laundry.pipes.h3.1": { who: "biscuit", text: "The valve just opened by itself. Or I pulled a lever. One of the two.", mood: "innocent", place: "radio", cut: true, rank: "hint" },
  "laundry.robes.1": { who: "juno", text: "Sixty-three bathrobes.", mood: "very quiet", place: "radio", cut: false },
  "laundry.robes.2": { who: "biscuit", text: "There's jam on this one.", mood: "quiet, looking closely", place: "radio", cut: false },
  "laundry.robes.3": { who: "juno", text: "They've been worn. This week.", mood: "understanding", place: "radio", cut: false },
  "laundry.robes.4": { who: "biscuit", text: "So they're alive.", mood: "hopeful", place: "radio", cut: false },
  "laundry.robes.5": { who: "juno", text: "And somebody's doing their laundry.", mood: "slowly", place: "radio", cut: false },
  "laundry.robes.6": { who: "concierge", text: "We change them every second day. Is something not to your satisfaction?", mood: "sincerely concerned", place: "hotel", cut: false },
  "laundry.robes.7": { who: "juno", text: "No. No, that's fine.", mood: "thrown", place: "radio", cut: false },
  "laundry.start.1": { who: "biscuit", text: "The only way out is through the machinery, and it's running.", mood: "worried", place: "radio", cut: false },
  "laundry.start.2": { who: "concierge", text: "I cannot stop the belts, I am afraid. They share a line with the pumps.", mood: "regretful", place: "hotel", cut: false },
  "laundry.start.3": { who: "juno", text: "What pumps?", mood: "sharp", place: "radio", cut: false },
  "laundry.start.4": { who: "concierge", text: "Do keep your elbows in.", mood: "changing the subject", place: "hotel", cut: false },
  "laundry.run1.1": { who: "biscuit", text: "Keep to the middle. The middle's good!", mood: "excited, scared", place: "radio", cut: true, rank: "chat" },
  "laundry.run2.1": { who: "biscuit", text: "Irons! Those are irons!", mood: "yelping", place: "radio", cut: true, rank: "chat" },
  "laundry.run3.1": { who: "biscuit", text: "I can see the end. And a lot of towels.", mood: "hopeful", place: "radio", cut: true, rank: "chat" },
  "laundry.out.1": { who: "biscuit", text: "We're through. We're also very clean.", mood: "dazed", place: "radio", cut: false },
  "laundry.socks.1": { who: "biscuit", text: "Forty shelves of single socks.", mood: "in awe", place: "radio", cut: true, rank: "chat" },
  "laundry.socks.2": { who: "juno", text: "They kept every one.", mood: "reading a label", place: "radio", cut: true, rank: "chat" },
  "laundry.socks.3": { who: "concierge", text: "One never knows who might come back.", mood: "dignified", place: "hotel", cut: true, rank: "chat" },
  "laundry.steam.1": { who: "biscuit", text: "Whoa. That went through the whole house. The washing machines are turning again.", mood: "startled, then pleased", place: "radio", cut: false },
  "laundry.steam.2": { who: "juno", text: "And the door to Pressing has its steam back.", mood: "satisfied", place: "radio", cut: false },
  "laundry.start.button.1": { who: "biscuit", text: "That was the start button. Sorry about the towels.", mood: "sheepish", place: "radio", cut: true, rank: "chat" },
};

export const goals: Record<string, string> = {
  "laundry.goal.in": "Find a way through the Laundry",
  "laundry.goal.bellhops": "Deal with the bellhops, or keep away from their door",
  "laundry.goal.pipes": "Steer a Kite through the pipes to the valve",
  "laundry.goal.robes": "See what is in the basket",
  "laundry.goal.run": "Fly through the machinery",
  "laundry.goal.exit": "Find the way out",
};

export const asks: Asks = {
};
