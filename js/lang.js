// Два языка: русский (оригинал в коде) и английский (словарь ниже).
// Любой русский текст, которого нет в словаре, показывается как есть.
(() => {
  const EN = {
    // --- меню и интерфейс ---
    'ПАРТИЯ НА ЖИЗНЬ': 'A GAME FOR YOUR LIFE',
    'Партия на жизнь': 'A Game for Your Life',
    'Ночь. Чужой дом на отшибе, дверь не заперта. Говорят, хозяин очень любит шахматы.': 'Night. A lonely house on the edge of town, the door unlocked. They say the owner is very fond of chess.',
    'Сложно': 'Hard',
    'Очень сложно': 'Very hard',
    'Кошмар': 'Nightmare',
    'ВОЙТИ В ДОМ': 'ENTER THE HOUSE',
    'Лучше в наушниках. Фигуры можно перетаскивать. Но за ход не по правилам он убивает.': 'Best with headphones. You can drag the pieces. But he kills you for an illegal move.',
    '⚙ Настройки': '⚙ Settings',
    'Подсказки: точки ходов (H)': 'Hints: move dots (H)',
    'Звук (M)': 'Sound (M)',
    'Яркость': 'Brightness',
    'Закрыть': 'Close',
    'БЕГ': 'RUN',
    'ВСТАТЬ': 'STAND UP',
    'Поверни телефон горизонтально': 'Turn your phone sideways',
    'В кого превратить пешку?': 'Promote the pawn to:',
    'Ферзь': 'Queen', 'Ладья': 'Rook', 'Слон': 'Bishop', 'Конь': 'Knight',
    'СЫГРАТЬ ЕЩЁ': 'PLAY AGAIN',
    'В МЕНЮ': 'MENU',
    'Для игры нужен JavaScript.': 'This game needs JavaScript.',
    // --- ход, подсказки ---
    'Он думает…': 'He is thinking…',
    'ШАХ! Твой ход': 'CHECK! Your move',
    'Твой ход': 'Your move',
    'Нажми «ВСТАТЬ»': 'Tap “STAND UP”',
    'ПРОБЕЛ — встать из кресла': 'SPACE — get up from the chair',
    'Беги! Ищи входную дверь': 'Run! Find the front door',
    'Найди входную дверь': 'Find the front door',
    'Подсказки включены': 'Hints on',
    'Подсказки выключены': 'Hints off',
    'Дверь захлопнулась…': 'The door slammed shut…',
    'Заперто!': 'Locked!',
    'Беги в лес!': 'Run into the forest!',
    'W A S D — идти, мышь — смотреть. Зайди в дом': 'W A S D to walk, mouse to look. Go inside the house',
    'Нажми или перетащи фигуру. Мышь к краю экрана — осмотреться.': 'Click or drag a piece. Move the mouse to the screen edge to look around.',
    'Его короля больше нет… а он и не заметил!': 'His king is gone… and he did not notice!',
    'Кажется, он не заметил…': 'It seems he did not notice…',
    // --- начало ---
    'Добро пожаловать…': 'Welcome…',
    'Проснулся?': 'Awake?',
    'Это твоё кресло. Удобное, правда?': 'This is your chair. Comfortable, isn’t it?',
    'Если хочешь жить — обыграй меня.': 'If you want to live, beat me.',
    'Белые — твои. И не вздумай жульничать.': 'White is yours. And don’t you dare cheat.',
    'Снова в кресле? Играем.': 'Back in the chair? Let’s play.',
    // --- концовки ---
    'Мат.': 'Checkmate.',
    'Ты проиграл. А значит — ты мой.': 'You lost. Which means you are mine.',
    'Мат. Ты проиграл.': 'Checkmate. You lost.',
    'Куда же ты?': 'Where do you think you’re going?',
    'Нет…': 'No…',
    'Ты обыграл меня.': 'You beat me.',
    'Но так просто я тебя не отпущу.': 'But I won’t let you go that easily.',
    'Считаю до пяти. Беги.': 'I count to five. Run.',
    'Пять. Я иду искать.': 'Five. I’m coming to find you.',
    'ТЫ УМЕР': 'YOU DIED',
    'Он не любит, когда его заставляют ждать.': 'He does not like to be kept waiting.',
    'ТЫ СБЕЖАЛ': 'YOU ESCAPED',
    // --- шахматные ничьи и жульничество ---
    'Ничья — это не победа. Играем ещё.': 'A draw is not a victory. We play again.',
    'Ничья? Это не мат. Ты проиграл.': 'A draw? That is not checkmate. You lost.',
    'Это не мат. Ты не справился.': 'That is not checkmate. You failed.',
    'Так не ходят. Ты думал, я не замечу?': 'That is not how it moves. Did you think I wouldn’t notice?',
    'Нет такого хода. Ты обманул меня?': 'There is no such move. Did you cheat me?',
    'Фигура не ходит так! Ты за дурака меня держишь?': 'That piece doesn’t move like that! Do you take me for a fool?',
    'Жульничать вздумал? Я вижу всё.': 'Trying to cheat? I see everything.',
    'Это не по правилам. А значит — ты проиграл.': 'That breaks the rules. Which means you lost.',
    'Моего короля?! Ты за это заплатишь.': 'My king?! You will pay for that.',
    'Ты посмел тронуть моего короля?!': 'You dared to touch my king?!',
    'Мой король! Руки прочь!': 'My king! Hands off!',
    'Короля?! Ты хоть понимаешь, что ты натворил?': 'The king?! Do you even understand what you’ve done?',
    'За короля ты ответишь жизнью.': 'You will answer for the king with your life.',
    'Пат. Ничья… Скучно.': 'Stalemate. A draw… Boring.',
    'Пат. Ни победы, ни поражения. Фу.': 'Stalemate. No victory, no defeat. Ugh.',
    'Ходов нет, а мата нет. Какая скука.': 'No moves, and no mate. How dull.',
    'Пат? Ты трус или просто слабый?': 'Stalemate? Are you a coward or just weak?',
    'Пат. Такой исход хуже поражения.': 'Stalemate. That is worse than a loss.',
    'Ходы повторяются. Ничья… Скучно.': 'The moves repeat. A draw… Boring.',
    'Ты ходишь по кругу. Ничья, трус.': 'You walk in circles. A draw, coward.',
    'Опять то же самое? Ничья.': 'The same again? A draw.',
    'Мы топчемся на месте. Ничья.': 'We are treading water. A draw.',
    'Повторение. Тебе нечем меня удивить.': 'Repetition. You have nothing to surprise me with.',
    'Пятьдесят ходов без толку. Ничья.': 'Fifty moves for nothing. A draw.',
    'Мы слишком долго возимся. Ничья.': 'We are dragging this out. A draw.',
    'Пятьдесят ходов — и ничего. Какая скука.': 'Fifty moves — and nothing. How boring.',
    'Никто не продвинулся. Ничья, и мне это не нравится.': 'Nobody got anywhere. A draw, and I don’t like it.',
    'Ничья по счёту ходов. Ты зря тянул время.': 'A draw by move count. You stalled for nothing.',
    'Нечем ставить мат. Ничья.': 'No way to mate. A draw.',
    'Фигур не осталось. Ничья.': 'No pieces left. A draw.',
    'Матовать нечем. Ничья… Фу.': 'Nothing to mate with. A draw… Ugh.',
    'Доска пуста, победителя нет. Ничья.': 'The board is empty, no winner. A draw.',
    'Силы кончились у обоих. Ничья.': 'We both ran out of strength. A draw.',
    // --- ярость при пате ---
    'ПАТ?!': 'STALEMATE?!',
    'ПАТ?!!': 'STALEMATE?!!',
    'Ты почти выиграл — и испугался довести дело до конца?! Издеваешься надо мной?': 'You almost won — and got scared to finish it?! Are you mocking me?',
    'Ты выиграл партию и сам её выбросил! Как это называется?!': 'You won the game and threw it away yourself! What do you call that?!',
    'Я готов был проиграть, а ты… подарил мне ничью?! Ты оскорбляешь меня!': 'I was ready to lose, and you… gave me a draw?! You insult me!',
    'Ты не смог добить меня! Трус! Ничтожество!': 'You couldn’t finish me! Coward! Worthless!',
    'Столько фигур перевеса — и пат?! Ты смеёшься надо мной?!': 'So many pieces ahead — and stalemate?! Are you laughing at me?!',
    'Мат был в ОДИН ход! В один!': 'Mate was in ONE move! One!',
    'Ты это сделал нарочно?! Ты что, слепой?!': 'Did you do that on purpose?! Are you blind?!',
    'МАТ БЫЛ В ОДИН ХОД!': 'MATE WAS IN ONE MOVE!',
    'Один! Всего один ход! И ты поставил пат?!': 'One! Just one move! And you gave stalemate?!',
    'Ты был в шаге от победы!': 'You were one step from victory!',
    'В шаге! И сам всё испортил! Идиот!': 'One step! And you ruined it yourself! Idiot!',
    'Мат! Тебе нужен был один ход!': 'Mate! You needed one move!',
    'Я уже лежал перед тобой — и ты отвернулся!': 'I was lying at your feet — and you turned away!',
    'Один ход до мата!': 'One move from mate!',
    'Ты сам вырвал у себя победу! Как можно быть таким тупым?!': 'You tore the win from your own hands! How can anyone be so stupid?!',
    'Хорошо. Давай по-другому.': 'Fine. Let’s do it differently.',
    'Вот задача: мат в два хода. Решишь — получишь второй шанс.': 'Here is a puzzle: mate in two moves. Solve it and you get a second chance.',
    'Не решишь — умрёшь.': 'Fail — and you die.',
    'Не смог. Второго шанса не будет.': 'You could not. There will be no second chance.',
    'Не справился. Ты мне больше не нужен.': 'You failed. I don’t need you anymore.',
    'Не решил. Жаль. Нет, не жаль.': 'Not solved. Pity. No, not a pity.',
    'Задача оказалась тебе не по зубам.': 'The puzzle was too much for you.',
    'Время вышло. Для тебя.': 'Time is up. For you.',
    'Что?..': 'What?..',
    'Решил. Ладно. Второй шанс. Только один.': 'Solved. Fine. A second chance. Only one.',
    'Ты решил… Не ожидал. Один шанс, не больше.': 'You solved it… I didn’t expect that. One chance, no more.',
    'Хм. Не такой ты и слабый. Играем снова. Последний раз.': 'Hm. You are not that weak. We play again. The last time.',
    'Решено верно. Живи. Пока.': 'Solved correctly. Live. For now.',
    'Умеешь, когда хочешь. Второй шанс. Не трать его.': 'You can when you want to. A second chance. Don’t waste it.',
    // --- реплики по ходу партии ---
    'Вкусно.': 'Delicious.',
    'Минус ещё один.': 'One more gone.',
    'Ты сам мне это отдал.': 'You gave it to me yourself.',
    'Твоих всё меньше.': 'Fewer and fewer of yours.',
    'Хрустит приятно.': 'A pleasant crunch.',
    'Шах, человечек.': 'Check, little human.',
    'Беги, король. Беги.': 'Run, king. Run.',
    'Шах. Слышишь, как стучит сердце?': 'Check. Can you hear your heart pounding?',
    'Твоему королю некуда прятаться.': 'Your king has nowhere to hide.',
    'Шах. Ты уже дрожишь.': 'Check. You’re already trembling.',
    'Ты серьёзно? Просто так отдал фигуру?': 'Are you serious? You just gave the piece away?',
    'Какой жалкий ход. Спасибо.': 'What a pathetic move. Thank you.',
    'Ты вообще смотришь на доску?': 'Are you even looking at the board?',
    'Даже мне стыдно за такой ход.': 'Even I am ashamed of that move.',
    'Я думал, ты сильнее. Зря.': 'I thought you were stronger. My mistake.',
    'Ты посмел?': 'You dared?',
    'Это тебе дорого обойдётся.': 'This will cost you dearly.',
    'Хм... Ты не так глуп.': 'Hm... You are not so stupid.',
    'Ты забрал моё. Запомню.': 'You took what is mine. I will remember.',
    'Больно. Но недолго тебе радоваться.': 'It hurts. But you won’t rejoice for long.',
    'Я жду.': 'I am waiting.',
    'Думай быстрее. Я голоден.': 'Think faster. I am hungry.',
    'Я смотрю только на тебя.': 'I am looking only at you.',
    'Многие сидели в этом кресле до тебя.': 'Many have sat in this chair before you.',
    'Ходи. Или я начну без хода.': 'Move. Or I will begin without a move.',
    'Интересно...': 'Interesting...',
    'Ты уверен?': 'Are you sure?',
    'У тебя дрожат руки.': 'Your hands are shaking.',
    'Тик-так. Время идёт.': 'Tick-tock. Time is passing.',
    'Не спеши. Всё равно проиграешь.': 'Take your time. You will lose anyway.'
  };

  const PATTERNS = [
    [/^Ходов в партии: (\d+)\.$/, 'Moves played: $1.'],
    [/^Ты обыграл монстра и убежал в лес\. Ходов в партии: (\d+)\.$/, 'You beat the monster and ran into the forest. Moves played: $1.'],
    [/^ЗАДАЧА: мат за (\d+) (?:ход|хода)$/, 'PUZZLE: mate in $1']
  ];

  let lang = 'ru';
  try { lang = localStorage.getItem('chessLang') || ((navigator.language || 'ru').toLowerCase().startsWith('ru') ? 'ru' : 'en'); } catch (e) { /* без памяти */ }

  function tr(text) {
    if (lang !== 'en' || !text) return text;
    if (EN[text]) return EN[text];
    for (const [re, to] of PATTERNS) if (re.test(text)) return text.replace(re, to);
    return text;
  }

  // Переводит весь статичный текст страницы; оригинал помнит в узле
  function apply() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.parentNode.tagName === 'SCRIPT' || n.parentNode.tagName === 'STYLE') continue;
      if (n.__ru === undefined) n.__ru = n.nodeValue;
      const raw = n.__ru, key = raw.trim();
      if (!key) continue;
      n.nodeValue = lang === 'en' ? raw.replace(key, tr(key)) : raw;
    }
    document.documentElement.lang = lang;
    document.title = tr('Партия на жизнь');
    const b = document.getElementById('langBtn');
    if (b) b.textContent = lang === 'en' ? 'RU' : 'EN';
  }

  function set(l) {
    lang = l;
    try { localStorage.setItem('chessLang', l); } catch (e) { /* без памяти */ }
    apply();
  }

  window.LANG = { tr, apply, set, get: () => lang, dictionary: EN };
  window.tr = tr;
})();
