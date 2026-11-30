window.Run32Examples = [
{
"id": "hello",
"name": "Hello",
"code": "// Welcome to Latin Script! Press Run (or Ctrl+Enter).\nlet name = \"Stick Hubs\"\nprint(\"Hello, {name}!\")\n\nlet score: int = 0\nfor i in 1..=5 {\n  score += i * 10\n}\nprint(\"Your score is {score}\")\n\nif score > 100 {\n  print(\"Amazing!\")\n} else {\n  print(\"Keep going!\")\n}\n"
},
{
"id": "types",
"name": "Types",
"code": "// Latin Script checks types before your code runs.\nlet hp: int = 100        // whole number\nlet speed: float = 2.5   // decimal\nlet hero: str = \"Akami\"  // text\nlet alive: bool = true\n\n// Try this and see the red underline:\n// hp = \"full\"\n\nlet pet: str? = null     // ? means \"might be null\"\nprint(pet ?? \"no pet yet\")\npet = \"cat\"\nif pet != null {\n  print(\"{hero} has a {pet.upper()}\")\n}\n\n// No more JavaScript surprises: \"5\" == 5 is never true\nprint(\"5\" == \"5\")\nprint(int(\"5\") == 5)\n"
},
{
"id": "functions",
"name": "Functions and match",
"code": "fn area(w: float, h: float) -> float {\n  return w * h\n}\n\nfn grade(score: int) -> str {\n  return match score {\n    90..=100 => \"A\"\n    80..90 => \"B\"\n    70..80 => \"C\"\n    _ => \"Keep practising\"\n  }\n}\n\nprint(area(3, 4.5))\nfor s in [95, 83, 71, 40] {\n  print(\"{s}: {grade(s)}\")\n}\n\n// short functions\nlet double = (x: int) => x * 2\nprint([1, 2, 3].map(double))\nprint([5, 12, 8, 30].filter(n => n > 10))\n"
},
{
"id": "classes",
"name": "Classes",
"code": "class Hero {\n  name: str\n  hp: int = 100\n  items: str[] = []\n\n  fn new(name: str) {\n    self.name = name\n  }\n\n  fn hurt(amount: int) {\n    self.hp = max(0, self.hp - amount)\n    if self.hp == 0 {\n      print(\"{self.name} is out!\")\n    }\n  }\n\n  fn pickUp(item: str) {\n    self.items.push(item)\n  }\n}\n\nclass Wizard extends Hero {\n  mana: int = 50\n  fn cast() -> str {\n    self.mana -= 10\n    return \"{self.name} casts a spell! ({self.mana} mana left)\"\n  }\n}\n\nlet a = Hero(\"Akami\")\na.pickUp(\"sword\")\na.hurt(30)\nprint(a)\n\nlet w = Wizard(\"Sinta\")\nprint(w.cast())\n"
},
{
"id": "game",
"name": "Game: catch the stars",
"code": "// Catch the stars! Arrows to move, space to jump.\nstage.background = \"#bfe3ff\"\nlet player = Stickman(0, -150, \"#e8423c\")\nlet star = Sprite(\"⭐\", randint(-200, 200), 160)\nlet score = 0\nlet label = Text(\"Score: 0\", 0, 150)\n\non frame {\n  if key(\"left\") { player.x -= 4 }\n  if key(\"right\") { player.x += 4 }\n  player.keepOnStage()\n\n  star.y -= 3\n  star.turn(4)\n  if player.touching(star) {\n    score += 1\n    beep(880, 0.1)\n    reset()\n  } else if star.y < -180 {\n    reset()\n  }\n  label.text = \"Score: {score}\"\n}\n\non key(\"space\") {\n  player.jump(11)\n}\n\nfn reset() {\n  star.goto(randint(-200, 200), 180)\n}\n"
},
{
"id": "balls",
"name": "Bouncing balls",
"code": "// Bouncing balls. Click to add more!\nstage.background = \"#20232a\"\nlet colors = [\"#e8423c\", \"#3c8de8\", \"#3cc45a\", \"#f0b429\", \"#a35ee0\"]\nlet balls = []\n\nfn addBall(x: float, y: float) {\n  let b = Sprite(\"circle\", x, y)\n  b.color = colors.random() ?? \"#fff\"\n  b.size = randint(40, 90)\n  b.point(randint(0, 359))\n  balls.push(b)\n}\n\nfor i in 0..5 { addBall(0, 0) }\n\non frame {\n  for b in balls {\n    b.move(4)\n    b.bounce()\n  }\n}\n\non click {\n  addBall(x, y)\n  beep(300 + balls.length * 40, 0.05)\n}\n"
},
{
"id": "draw",
"name": "Drawing",
"code": "// Drawing with the pen: hold the mouse and move.\nstage.background = \"#fffdf5\"\nlet last = {x: 0, y: 0}\nlet hue = 0\nText(\"Hold the mouse to draw. Press C to clear.\", 0, 160, 16)\n\non frame {\n  if mouse.down {\n    hue = (hue + 3) % 360\n    stage.line(last.x, last.y, mouse.x, mouse.y, \"hsl({hue}, 80%, 50%)\", 6)\n  }\n  last = {x: mouse.x, y: mouse.y}\n}\n\non key(\"c\") {\n  stage.clearPen()\n}\n"
}
];
