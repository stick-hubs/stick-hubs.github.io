// The code menu on the left of the Code tab, like the old block categories.
// Each item: [what it does, the code it adds, extra search words]
const CATEGORIES = [
    {id: 'events', name: 'Events', color: '#ffbf00', items: [
        ['When the green flag is clicked', 'on start {\n  \n}\n', 'flag begin run'],
        ['Every frame (forever)', 'on frame {\n  \n}\n', 'forever loop always'],
        ['When a key is pressed', 'on key("space") {\n  \n}\n', 'press keyboard'],
        ['When a key is let go', 'on keyup("space") {\n  \n}\n', 'release'],
        ['When this sprite is clicked', 'on clicked {\n  \n}\n', 'tap mouse press'],
        ['When the stage is clicked', 'on click {\n  \n}\n', 'tap mouse'],
        ['When I get a message', 'on message("go") {\n  \n}\n', 'receive broadcast'],
        ['Send a message', 'send("go")', 'broadcast'],
        ['When I start as a clone', 'on cloned {\n  \n}\n', 'clone start'],
        ['When the stop sign is clicked', 'on stop {\n  \n}\n', 'end'],
        ['Every 2 seconds', 'every 2 {\n  \n}\n', 'repeat timer interval'],
        ['After 3 seconds', 'after 3 {\n  \n}\n', 'later delay timeout']
    ]},
    {id: 'motion', name: 'Motion', color: '#4c97ff', items: [
        ['Move 10 steps', 'self.move(10)', 'walk forward'],
        ['Turn 15 degrees', 'self.turn(15)', 'rotate spin'],
        ['Point in a direction', 'self.point(90)', 'direction angle'],
        ['Point towards the mouse', 'self.pointTowards("mouse")', 'face look at'],
        ['Go to x and y', 'self.goto(0, 0)', 'position place teleport'],
        ['Go to the mouse', 'self.goto("mouse")', 'follow pointer'],
        ['Go to a random place', 'self.goto("random")', 'random position'],
        ['Glide to x and y', 'await self.glide(0, 0, 1)', 'slide smooth move'],
        ['Change x by 10', 'self.x += 10', 'right left'],
        ['Change y by 10', 'self.y += 10', 'up down'],
        ['Set x to 0', 'self.x = 0', 'position'],
        ['Set y to 0', 'self.y = 0', 'position'],
        ['If on edge, bounce', 'self.bounce()', 'wall edge'],
        ['Keep on the stage', 'self.keepOnStage()', 'edge fence'],
        ['Move with the arrow keys', 'on frame {\n  if key("left") { self.x -= 5 }\n  if key("right") { self.x += 5 }\n  if key("up") { self.y += 5 }\n  if key("down") { self.y -= 5 }\n}\n', 'control player walk'],
        ['Jump with gravity', 'on start {\n  self.gravity = 0.8\n  self.floor = -120\n}\n\non key("space") {\n  self.jump(12)\n}\n', 'platformer fall'],
        ['x position', 'self.x', 'where'],
        ['y position', 'self.y', 'where'],
        ['Direction', 'self.angle', 'angle']
    ]},
    {id: 'looks', name: 'Looks', color: '#9966ff', items: [
        ['Say something for 2 seconds', 'await self.say("Hello!", 2)', 'talk speech bubble'],
        ['Say something', 'self.say("Hello!")', 'talk speech bubble'],
        ['Think something', 'self.think("Hmm...")', 'thought bubble'],
        ['Switch costume', 'self.costume = "costume2"', 'look picture'],
        ['Next costume', 'self.nextCostume()', 'animate animation'],
        ['Switch backdrop', 'stage.backdrop = "backdrop1"', 'background scene'],
        ['Next backdrop', 'stage.nextBackdrop()', 'background scene'],
        ['Set size to 100%', 'self.size = 100', 'scale big small'],
        ['Change size by 10', 'self.size += 10', 'grow bigger'],
        ['Set an effect', 'self.effect("ghost", 50)', 'color ghost transparent brightness'],
        ['Clear effects', 'self.clearEffects()', 'reset'],
        ['Show', 'self.show()', 'visible appear'],
        ['Hide', 'self.hide()', 'invisible disappear'],
        ['Go to the front', 'self.front()', 'layer top'],
        ['Go to the back', 'self.back()', 'layer bottom'],
        ['Costume number', 'self.costumeNumber', 'which']
    ]},
    {id: 'sound', name: 'Sound', color: '#cf63cf', items: [
        ['Play a sound', 'self.play("pop")', 'music noise audio'],
        ['Play a sound until done', 'await self.playUntilDone("pop")', 'wait music'],
        ['Stop all sounds', 'self.stopSounds()', 'quiet silence'],
        ['Beep', 'beep(440, 0.2)', 'tone note'],
        ['Set volume', 'self.volume = 100', 'loud quiet'],
        ['Loudness of the microphone', 'loudness()', 'mic']
    ]},
    {id: 'control', name: 'Control', color: '#ffab19', items: [
        ['Wait 1 second', 'await wait(1)', 'pause delay sleep'],
        ['Repeat 10 times', 'for i in 0..10 {\n  \n}\n', 'loop times'],
        ['Forever', 'while true {\n  \n  nextFrame()\n}\n', 'loop always'],
        ['If', 'if true {\n  \n}\n', 'condition check'],
        ['If / else', 'if true {\n  \n} else {\n  \n}\n', 'condition otherwise'],
        ['Repeat until', 'while not self.touching("edge") {\n  \n  nextFrame()\n}\n', 'loop until'],
        ['Wait one frame', 'nextFrame()', 'tick'],
        ['Make a clone of me', 'self.clone()', 'copy duplicate'],
        ['Delete this clone', 'self.remove()', 'destroy delete'],
        ['Stop this sprite', 'self.stop()', 'end'],
        ['Stop everything', 'stopAll()', 'end game over'],
        ['Match (choose one)', 'match value {\n  1 => print("one")\n  2 => print("two")\n  _ => print("other")\n}\n', 'switch case']
    ]},
    {id: 'sensing', name: 'Sensing', color: '#5cb1d6', items: [
        ['Touching another sprite?', 'if self.touching(sprite("Apple")) {\n  \n}\n', 'hit collide collision'],
        ['Touching the mouse?', 'self.touching("mouse")', 'hover'],
        ['Touching the edge?', 'self.touching("edge")', 'wall'],
        ['Touching a colour?', 'self.touchingColor("#ff0000")', 'color'],
        ['Distance to the mouse', 'self.distanceTo("mouse")', 'how far'],
        ['Key pressed?', 'key("space")', 'keyboard'],
        ['Mouse x and y', 'mouse.x, mouse.y', 'pointer position'],
        ['Mouse down?', 'mouse.down', 'click pressed'],
        ['Ask and wait', 'let answer = await ask("What is your name?")', 'question input type'],
        ['Timer', 'timer()', 'time seconds clock'],
        ['Reset the timer', 'resetTimer()', 'clock'],
        ['Username', 'username()', 'player name']
    ]},
    {id: 'operators', name: 'Operators', color: '#59c059', items: [
        ['Random number', 'randint(1, 10)', 'pick random dice'],
        ['Random decimal', 'random()', 'chance'],
        ['Add, take away, times, divide', '1 + 2 * 3 - 4 / 2', 'math plus minus multiply'],
        ['Remainder (mod)', '10 % 3', 'modulo mod'],
        ['Round', 'round(2.5)', 'whole number'],
        ['Absolute value', 'abs(-5)', 'positive'],
        ['And / or / not', 'a and b or not c', 'logic boolean'],
        ['Equals?', 'a == b', 'same compare'],
        ['Join text', '"Hi {name}!"', 'string join combine text'],
        ['Length of text', 'len("apple")', 'size count letters'],
        ['Turn a number into text', 'str(42)', 'string convert'],
        ['Turn text into a number', 'int("42")', 'number convert'],
        ['Print to the console', 'print("Hello")', 'log debug console']
    ]},
    {id: 'variables', name: 'Variables', color: '#ff8c1a', items: [
        ['Make a variable here', 'let score = 0', 'var new'],
        ['Stick Lab variable (shows on the stage)', 'vars.score = 0', 'global score variable'],
        ['Change a variable by 1', 'vars.score += 1', 'add increase points'],
        ['A number that never changes', 'const SPEED = 5', 'constant'],
        ['Score that goes up when you touch', 'on frame {\n  if self.touching(sprite("Coin")) {\n    vars.score += 1\n  }\n}\n', 'points coin collect']
    ]},
    {id: 'lists', name: 'Lists', color: '#ff661a', items: [
        ['Make a list', 'let items = ["apple", "pear"]', 'array new'],
        ['Add to a list', 'items.push("banana")', 'append insert'],
        ['Item number 1', 'items[0]', 'get first'],
        ['Length of a list', 'len(items)', 'count size'],
        ['For each item', 'for item in items {\n  print(item)\n}\n', 'loop each'],
        ['Stick Lab list', 'lists.names', 'global list']
    ]},
    {id: 'functions', name: 'My Code', color: '#ff6680', items: [
        ['A function', 'fn double(n: int) -> int {\n  return n * 2\n}\n', 'my block define make'],
        ['A function with no answer', 'fn reset() {\n  self.goto(0, 0)\n}\n', 'my block'],
        ['A class (a kind of thing)', 'class Enemy {\n  hp: int = 10\n  fn hit() {\n    self.hp -= 1\n  }\n}\n', 'object'],
        ['Try / catch a problem', 'try {\n  \n} catch e {\n  print(e)\n}\n', 'error']
    ]},
    {id: 'physics', name: 'Physics', color: '#2fa36b', items: [
        ['Turn on physics', 'self.physics("box", "moving")', 'gravity fall'],
        ['Fixed (doesn\'t move)', 'self.physics("box", "fixed")', 'ground floor wall'],
        ['Turn off physics', 'self.noPhysics()', 'stop'],
        ['Gravity', 'physics.gravity(0, -10)', 'fall down'],
        ['Walls at the edges', 'physics.edges(true)', 'border'],
        ['Push', 'self.push(5, 10)', 'force throw'],
        ['Set speed', 'self.setVelocity(0, 0)', 'velocity'],
        ['Spin', 'self.spin(5)', 'rotate'],
        ['Bounciness', 'self.setPhysics("bounciness", 70)', 'bounce friction heaviness'],
        ['On the ground?', 'self.onTheGround()', 'landed'],
        ['Pin to another sprite', 'self.pin(sprite("Box"))', 'join attach'],
        ['Spring to another sprite', 'self.spring(sprite("Box"), 50)', 'join'],
        ['Ragdoll on', 'self.ragdoll(true)', 'floppy stickman'],
        ['Throw the ragdoll', 'self.throwRagdoll(5, 15)', 'fling']
    ]},
    {id: 'effects', name: 'Effects', color: '#e0457b', items: [
        ['Burst of sparkles', 'self.burst("sparkles")', 'particles explosion confetti'],
        ['Weather', 'effects.weather("rain")', 'snow leaves'],
        ['Stop the weather', 'effects.stopWeather()', 'clear'],
        ['Shake the screen', 'effects.shake(10, 0.5)', 'earthquake camera']
    ]},
    {id: 'online', name: 'Online', color: '#0fbd8c', items: [
        ['Join a room', 'online.join("my-game")', 'multiplayer friends'],
        ['Send to other players', 'online.send("hello")', 'multiplayer message'],
        ['Newest message', 'online.message()', 'receive'],
        ['Who sent it', 'online.from()', 'player'],
        ['How many players', 'online.players()', 'count'],
        ['Touch controls for phones', 'touchControls("auto")', 'mobile joystick tablet']
    ]}
];

const ALL = [];
CATEGORIES.forEach(c => c.items.forEach(([label, code, words]) => {
    ALL.push({cat: c, label, code, text: `${label} ${code} ${words || ''} ${c.name}`.toLowerCase()});
}));

const search = query => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return ALL;
    return ALL
        .map(item => {
            let score = 0;
            for (const w of words) {
                const at = item.text.indexOf(w);
                if (at < 0) return null;
                score += item.label.toLowerCase().indexOf(w) >= 0 ? 2 : 1;
            }
            return {item, score};
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score)
        .map(r => r.item);
};

export {CATEGORIES, ALL, search};
