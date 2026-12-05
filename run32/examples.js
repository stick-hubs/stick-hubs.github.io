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
},
{
"id": "walk3d",
"name": "3D: walk around town",
"code": "// 3D! Walk around with the arrow keys, space to jump.\nworld.sky = \"#9fd3ff\"\nworld.fog = 60\nGround(80, \"grass\")\n\nlet hero = Stickman3D(0, 0, 0, \"#e8423c\")\ncamera.follow(hero, 7, 3)\n\n// a little town of boxes and trees\nfor i in 0..12 {\n  Box(randint(-30, 30), 0, randint(-30, 30), randint(1, 4), \"stone\")\n  Tree(randint(-35, 35), randint(-35, 35), randint(2, 5))\n}\nlet tower = Box({x: 0, z: -12, w: 3, h: 6, d: 3, color: \"orange\"})\nText(\"Arrows to walk, space to jump\", 0, 160, 18)\n\non frame {\n  if key(\"left\") { hero.turn(-3) }\n  if key(\"right\") { hero.turn(3) }\n  if key(\"up\") { hero.move(0.12) }\n  if key(\"down\") { hero.move(-0.08) }\n}\n\non key(\"space\") {\n  hero.jump(0.25)\n}\n"
},
{
"id": "coins3d",
"name": "3D: coin collector",
"code": "// Collect the spinning coins before the time runs out!\nworld.sky = \"#ffd9a8\"\nworld.fog = 45\nworld.light(0.3, 1, 0.8)\nGround(60, \"sand\")\n\nlet player = Ball(0, 0, 0, 1, \"blue\")\nplayer.gravity = 0.015\ncamera.goto(0, 9, 12)\n\nlet coins = []\nfor i in 0..10 {\n  let c = Cylinder({x: randint(-20, 20), y: 0.5, z: randint(-20, 20), w: 1, h: 0.2, d: 1, color: \"gold\"})\n  c.roll = 90\n  coins.push(c)\n}\nlet score = 0\nlet label = Text(\"Coins: 0\", 0, 160, 24)\n\non frame {\n  if key(\"left\") { player.x -= 0.15 }\n  if key(\"right\") { player.x += 0.15 }\n  if key(\"up\") { player.z -= 0.15 }\n  if key(\"down\") { player.z += 0.15 }\n  camera.goto(player.x, 9, player.z + 12)\n  camera.lookAt(player)\n  for c in coins {\n    c.spin(4)\n    if c.visible and player.touching(c) {\n      c.hide()\n      score += 1\n      beep(990, 0.08)\n    }\n  }\n  label.text = score == 10 ? \"You got them all! ⭐\" : \"Coins: {score}\"\n}\n\non key(\"space\") {\n  player.jump(0.3)\n}\n"
},
{
"id": "tower3d",
"name": "3D: knock down the tower",
"code": "// Click the blocks to knock the tower down!\nworld.sky = \"#c7e6ff\"\nGround(40, \"#6fbf5a\")\ncamera.goto(8, 7, 12)\ncamera.lookAt(0, 3, 0)\n\nlet colors = [\"red\", \"orange\", \"yellow\", \"green\", \"blue\", \"purple\"]\nlet blocks = []\nfor level in 0..6 {\n  let b = Box({x: 0, y: level * 1.0, z: 0, w: 2, h: 1, d: 2, color: colors[level]})\n  b.gravity = 0.01\n  blocks.push(b)\n}\n\non click {\n  let b = thingAt(mouse.x, mouse.y)\n  if b != null {\n    b.push(random() * 0.3 - 0.15, 0.2, -0.15)\n    beep(300, 0.1)\n  }\n}\n\non frame {\n  camera.x = 12 * sin(timer() * 0.3)\n  camera.z = 12 * cos(timer() * 0.3)\n  camera.lookAt(0, 3, 0)\n}\n"
}
];
