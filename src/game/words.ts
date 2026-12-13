export const CATEGORIES: Record<string, string[]> = {
  Places: [
    'Lighthouse', 'Airport', 'Hospital', 'Library', 'Beach', 'Cinema', 'Prison', 'Zoo',
    'Bakery', 'Castle', 'Submarine', 'Campsite', 'Museum', 'Gym', 'Train station', 'Church',
    'Casino', 'Farm', 'Ski resort', 'Space station',
  ],
  Food: [
    'Pizza', 'Sushi', 'Pancakes', 'Burrito', 'Ice cream', 'Spaghetti', 'Popcorn', 'Curry',
    'Croissant', 'Waffles', 'Soup', 'Steak', 'Salad', 'Doughnut', 'Pretzel', 'Dumplings',
    'Lasagna', 'Omelette', 'Hot dog', 'Chocolate',
  ],
  Animals: [
    'Penguin', 'Giraffe', 'Octopus', 'Owl', 'Kangaroo', 'Snail', 'Shark', 'Fox',
    'Elephant', 'Bat', 'Flamingo', 'Hedgehog', 'Crocodile', 'Bee', 'Horse', 'Moth',
    'Wolf', 'Tortoise', 'Parrot', 'Jellyfish',
  ],
  Jobs: [
    'Firefighter', 'Dentist', 'Pilot', 'Chef', 'Teacher', 'Astronaut', 'Magician', 'Farmer',
    'Detective', 'Plumber', 'Librarian', 'Surgeon', 'Barista', 'Lifeguard', 'Tattoo artist', 'Judge',
    'Gardener', 'Taxi driver', 'Photographer', 'Beekeeper',
  ],
  Things: [
    'Umbrella', 'Toothbrush', 'Candle', 'Ladder', 'Mirror', 'Backpack', 'Guitar', 'Clock',
    'Scissors', 'Pillow', 'Bicycle', 'Telescope', 'Kite', 'Hammer', 'Compass', 'Balloon',
    'Lantern', 'Key', 'Map', 'Camera',
  ],
}

export const CATEGORY_NAMES = Object.keys(CATEGORIES)
export const MIXED = 'Mixed'
