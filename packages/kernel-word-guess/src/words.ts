import type { WordGuessLang, WordGuessLength } from './types';

/** Curated everyday four-letter English words (uppercase). */
export const WORDS_EN_4: readonly string[] = [
  'ABLE', 'ACID', 'AREA', 'ARMY', 'AWAY', 'BABY', 'BACK', 'BAKE', 'BALL', 'BAND', 'BANK', 'BARN',
  'BASE', 'BATH', 'BEAM', 'BEAN', 'BEAR', 'BEAT', 'BELL', 'BELT', 'BEND', 'BEST', 'BIRD', 'BITE',
  'BLUE', 'BOAT', 'BODY', 'BOIL', 'BOLD', 'BOLT', 'BONE', 'BOOK', 'BOOT', 'BORN', 'BOWL', 'BULB',
  'CAKE', 'CALM', 'CAMP', 'CARD', 'CARE', 'CART', 'CASE', 'CAVE', 'CELL', 'CHAT', 'CHEF', 'CITY',
  'CLAY', 'CLIP', 'CLUB', 'COAL', 'COAT', 'CODE', 'COIN', 'COLD', 'COOK', 'COOL', 'CORN', 'COST',
  'CREW', 'CROP', 'CUTE', 'DARK', 'DATE', 'DAWN', 'DEAL', 'DEAR', 'DECK', 'DEEP', 'DEER', 'DESK',
  'DICE', 'DIET', 'DIRT', 'DISH', 'DOCK', 'DOOR', 'DOVE', 'DRUM', 'DUCK', 'DUNE', 'DUSK', 'DUST',
  'EACH', 'EARN', 'EASE', 'EAST', 'EASY', 'ECHO', 'EDGE', 'EDIT', 'ELSE', 'EPIC', 'EVEN', 'EVER',
  'EXAM', 'FACE', 'FACT', 'FAIR', 'FALL', 'FARM', 'FAST', 'FATE', 'FEAR', 'FEED', 'FEEL', 'FERN',
  'FIND', 'FINE', 'FIRE', 'FISH', 'FIVE', 'FLAG', 'FLOW', 'FOAM', 'FOLD', 'FOLK', 'FOOD', 'FOOT',
  'FORK', 'FORM', 'FORT', 'FOUR', 'FREE', 'FROG', 'FUEL', 'FULL', 'FUND', 'GAME', 'GATE', 'GIFT',
  'GIRL', 'GLAD', 'GLOW', 'GOAL', 'GOAT', 'GOLD', 'GOLF', 'GOOD', 'GRAB', 'GRAY', 'GRID', 'GRIP',
  'GROW', 'GULF', 'HAIR', 'HALF', 'HALL', 'HAND', 'HANG', 'HARD', 'HARM', 'HAVE', 'HAWK', 'HAZE',
  'HEAD', 'HEAL', 'HEAP', 'HEAR', 'HEAT', 'HEEL', 'HELP', 'HERB', 'HERO', 'HIDE', 'HIGH', 'HIKE',
  'HILL', 'HINT', 'HIVE', 'HOLD', 'HOLE', 'HOME', 'HOOD', 'HOOK', 'HOPE', 'HORN', 'HOSE', 'HOST',
  'HOUR', 'HULL', 'HUNT', 'HURT', 'ICON', 'IDEA', 'INCH', 'INFO', 'INTO', 'IRON', 'ISLE', 'ITEM',
  'JADE', 'JAZZ', 'JOIN', 'JOKE', 'JUMP', 'JUNE', 'JURY', 'JUST', 'KEEN', 'KEEP', 'KELP', 'KEPT',
  'KICK', 'KIND', 'KING', 'KISS', 'KITE', 'KNEE', 'KNEW', 'KNIT', 'KNOB', 'KNOT', 'KNOW', 'LACE',
  'LACK', 'LADY', 'LAID', 'LAKE', 'LAMB', 'LAMP', 'LAND', 'LANE', 'LARK', 'LAST', 'LATE', 'LAVA',
  'LAWN', 'LEAD', 'LEAF', 'LEAK', 'LEAN', 'LEAP', 'LEFT', 'LEND', 'LENS', 'LESS', 'LIFE', 'LIFT',
  'LIKE', 'LILY', 'LIME', 'LINE', 'LINK', 'LION', 'LIST', 'LIVE', 'LOAD', 'LOAF', 'LOAN', 'LOCK',
  'LOFT', 'LOGO', 'LONE', 'LONG', 'LOOK', 'LOOP', 'LORD', 'LOSE', 'LOSS', 'LOST', 'LOUD', 'LOVE',
  'LUCK', 'LUMP', 'LUNG', 'LURE', 'LUSH', 'LUTE', 'LYNX', 'MADE', 'MAID', 'MAIL', 'MAIN', 'MAKE',
  'MALE', 'MALL', 'MALT', 'MANE', 'MANY', 'MARE', 'MARK', 'MARS', 'MASH', 'MASK', 'MASS', 'MAST',
  'MATE', 'MAZE', 'MEAL', 'MEAN', 'MEAT', 'MEEK', 'MEET', 'MELD', 'MELT', 'MEMO', 'MEND', 'MENU',
  'MERE', 'MESH', 'MESS', 'MICE', 'MILD', 'MILE', 'MILK', 'MILL', 'MIME', 'MIND', 'MINE', 'MINT',
  'MISS', 'MIST', 'MITE', 'MITT', 'MOAN', 'MOAT', 'MOCK', 'MODE', 'MOLE', 'MONK', 'MOOD', 'MOON',
  'MOOR', 'MORE', 'MOSS', 'MOST', 'MOTH', 'MOVE', 'MUCH', 'MULE', 'MUSE', 'MUSH', 'MUST', 'MUTE',
  'MYTH', 'NAIL', 'NAME', 'NAVY', 'NEAR', 'NEAT', 'NECK', 'NEED', 'NEON', 'NEST', 'NEWS', 'NEWT',
  'NEXT', 'NICE', 'NINE', 'NODE', 'NOON', 'NORM', 'NOSE', 'NOTE', 'NOUN', 'NOVA', 'NUMB', 'OATH',
  'OBEY', 'ODDS', 'ODOR', 'OKAY', 'OMEN', 'OMIT', 'ONCE', 'ONLY', 'ONTO', 'ONYX', 'OPAL', 'OPEN',
  'ORAL', 'ORCA', 'OVAL', 'OVEN', 'OVER', 'OXEN', 'PACE', 'PACK', 'PACT', 'PAGE', 'PAID', 'PAIL',
  'PAIN', 'PAIR', 'PALE', 'PALM', 'PANE', 'PANG', 'PANT', 'PARK', 'PART', 'PASS', 'PAST', 'PATH',
  'PAVE', 'PAWN', 'PEAK', 'PEAR', 'PEAT', 'PECK', 'PEEK', 'PEEL', 'PEEP', 'PEER', 'PELT', 'PERK',
  'PEST', 'PIER', 'PIKE', 'PILE', 'PILL', 'PINE', 'PINK', 'PINT', 'PIPE', 'PITA', 'PITH', 'PITY',
];

/** Curated common five-letter English words (uppercase). */
export const WORDS_EN_5: readonly string[] = [
  'ABOUT', 'ABOVE', 'ACORN', 'ACTOR', 'ADAPT', 'ADMIT', 'ADOPT', 'ADULT', 'AFTER', 'AGAIN', 'AGENT', 'AGREE',
  'ALARM', 'ALBUM', 'ALERT', 'ALIKE', 'ALIVE', 'ALLOW', 'ALONE', 'ALONG', 'ALTER', 'AMBER', 'AMONG', 'ANGEL',
  'ANGER', 'ANGLE', 'ANGRY', 'ANKLE', 'APPLE', 'APPLY', 'ARENA', 'ARGUE', 'ARISE', 'ARMOR', 'AROMA', 'ASIDE',
  'ASSET', 'ATTIC', 'AUDIO', 'AVOID', 'AWAKE', 'AWARD', 'AWARE', 'AWFUL', 'BACON', 'BADGE', 'BASIC', 'BASIN',
  'BATCH', 'BEACH', 'BEARD', 'BEAST', 'BEGIN', 'BEING', 'BELLY', 'BELOW', 'BENCH', 'BERRY', 'BIRTH', 'BLACK',
  'BLADE', 'BLAME', 'BLANK', 'BLAST', 'BLAZE', 'BLEND', 'BLESS', 'BLIND', 'BLINK', 'BLISS', 'BLOCK', 'BLOOM',
  'BLOWN', 'BOARD', 'BOAST', 'BONUS', 'BOOST', 'BOOTH', 'BOUND', 'BRAIN', 'BRAKE', 'BRAND', 'BRAVE', 'BREAD',
  'BREAK', 'BREED', 'BRICK', 'BRIDE', 'BRIEF', 'BRING', 'BRISK', 'BROAD', 'BROKE', 'BROOK', 'BROOM', 'BROTH',
  'BROWN', 'BRUSH', 'BUDDY', 'BUILD', 'BUILT', 'BUNCH', 'CABIN', 'CABLE', 'CAMEL', 'CANAL', 'CANDY', 'CANOE',
  'CARGO', 'CAROL', 'CARRY', 'CARVE', 'CATCH', 'CAUSE', 'CEDAR', 'CHAIN', 'CHAIR', 'CHALK', 'CHAMP', 'CHANT',
  'CHAOS', 'CHARM', 'CHART', 'CHASE', 'CHEAP', 'CHECK', 'CHEEK', 'CHEER', 'CHESS', 'CHEST', 'CHIEF', 'CHILD',
  'CHILI', 'CHILL', 'CHIRP', 'CHOIR', 'CHOSE', 'CHUNK', 'CIDER', 'CIVIC', 'CIVIL', 'CLAIM', 'CLAMP', 'CLASH',
  'CLASP', 'CLASS', 'CLEAN', 'CLEAR', 'CLERK', 'CLICK', 'CLIFF', 'CLIMB', 'CLING', 'CLOAK', 'CLOCK', 'CLONE',
  'CLOSE', 'CLOTH', 'CLOUD', 'CLOWN', 'COACH', 'COAST', 'COCOA', 'COLOR', 'COMET', 'COMFY', 'COMIC', 'COMMA',
  'CORAL', 'COUCH', 'COUGH', 'COULD', 'COUNT', 'COURT', 'COVER', 'CRACK', 'CRAFT', 'CRANE', 'CRASH', 'CRATE',
  'CRAVE', 'CRAWL', 'CRAZY', 'CREAM', 'CREED', 'CREEK', 'CREEP', 'CREST', 'CRIED', 'CRIME', 'CRISP', 'CROAK',
  'CROSS', 'CROWD', 'CROWN', 'CRUDE', 'CRUEL', 'CRUMB', 'CRUSH', 'CRUST', 'CUBIC', 'CUMIN', 'CURIO', 'CURLY',
  'CURRY', 'CURSE', 'CURVE', 'CYCLE', 'DAILY', 'DAIRY', 'DAISY', 'DANCE', 'DEALT', 'DEBIT', 'DEBUG', 'DEBUT',
  'DECAY', 'DECOR', 'DECOY', 'DELAY', 'DELTA', 'DELVE', 'DENIM', 'DENSE', 'DEPOT', 'DEPTH', 'DERBY', 'DETER',
  'DEVIL', 'DIARY', 'DIGIT', 'DINER', 'DINGO', 'DIODE', 'DIRTY', 'DISCO', 'DITCH', 'DITTO', 'DIVER', 'DIZZY',
  'DODGE', 'DOGMA', 'DOING', 'DOLLY', 'DONOR', 'DONUT', 'DOUBT', 'DOUGH', 'DOWRY', 'DOZEN', 'DRAFT', 'DRAIN',
  'DRAKE', 'DRAMA', 'DRANK', 'DRAPE', 'DRAWL', 'DRAWN', 'DREAD', 'DREAM', 'DRESS', 'DRIED', 'DRIER', 'DRIFT',
  'DRILL', 'DRINK', 'DRIVE', 'DROLL', 'DRONE', 'DROOL', 'DROOP', 'DROVE', 'DROWN', 'DRUID', 'DRYER', 'DUCHY',
  'DUMMY', 'DUNCE', 'DUSKY', 'DUSTY', 'DUVET', 'DWARF', 'DWELL', 'DWELT', 'DYING', 'EAGER', 'EAGLE', 'EARLY',
  'EARTH', 'EASEL', 'EATEN', 'EATER', 'EBONY', 'EDICT', 'EERIE', 'EGRET', 'EIGHT', 'EJECT', 'ELATE', 'ELBOW',
  'ELDER', 'ELECT', 'ELEGY', 'ELFIN', 'ELITE', 'ELOPE', 'ELUDE', 'EMAIL', 'EMBED', 'EMBER', 'EMCEE', 'EMPTY',
  'ENACT', 'ENDOW', 'ENEMY', 'ENJOY', 'ENSUE', 'ENTER', 'ENTRY', 'ENVOY', 'EPOCH', 'EPOXY', 'EQUAL', 'EQUIP',
  'ERASE', 'ERECT', 'ERODE', 'ERROR', 'ERUPT', 'ESSAY', 'ETHER', 'ETHIC', 'ETHOS', 'ETUDE', 'EVADE', 'EVENT',
  'EVERY', 'EVICT', 'EVOKE', 'EXACT', 'EXALT', 'EXCEL', 'EXERT', 'EXILE', 'EXIST', 'EXPEL', 'EXTOL', 'EXTRA',
  'EXULT', 'EYING', 'FABLE', 'FACET', 'FAINT', 'FAIRY', 'FAITH', 'FALSE', 'FANCY', 'FARCE', 'FATAL', 'FAULT',
  'FAUNA', 'FAVOR', 'FEAST', 'FEIGN', 'FELLA', 'FELON', 'FEMUR', 'FENCE', 'FERAL', 'FERRY', 'FETAL', 'FETCH',
  'FETUS', 'FEVER', 'FEWER', 'FIBER', 'FICUS', 'FIELD', 'FIEND', 'FIERY', 'FIFTH', 'FIFTY', 'FIGHT', 'FILER',
  'FILLY', 'FILMY', 'FILTH', 'FINAL', 'FINCH', 'FINER', 'FIRST', 'FISHY', 'FIXER', 'FIZZY', 'FJORD', 'FLAIL',
  'FLAIR', 'FLAKE', 'FLAKY', 'FLAME', 'FLANK', 'FLARE', 'FLASH', 'FLASK', 'FLECK', 'FLEET', 'FLESH', 'FLICK',
  'FLIER', 'FLING', 'FLINT', 'FLIRT', 'FLOAT', 'FLOCK', 'FLOOD', 'FLOOR', 'FLORA', 'FLOSS', 'FLOUR', 'FLOUT',
];

/** Four-character Chinese words & idioms (simplified). */
export const WORDS_ZH_4: readonly string[] = [
  '春暖花开', '风和日丽', '山清水秀', '鸟语花香', '万众一心', '兴高采烈', '心花怒放', '一帆风顺', '万事如意', '心想事成',
  '笑口常开', '平安喜乐', '岁岁平安', '年年有余', '天天向上', '好好学习', '身体健康', '工作顺利', '阖家幸福', '前程似锦',
  '马到成功', '金榜题名', '五湖四海', '天涯海角', '春夏秋冬', '东西南北', '琴棋书画', '笔墨纸砚', '锅碗瓢盆', '酸甜苦辣',
  '画龙点睛', '守株待兔', '掩耳盗铃', '井底之蛙', '亡羊补牢', '对牛弹琴', '雪中送炭', '锦上添花', '水落石出', '胸有成竹',
];

/** Five-character Chinese sayings & classic verse lines (public domain). */
export const WORDS_ZH_5: readonly string[] = [
  '瑞雪兆丰年', '春风吹又生', '更上一层楼', '海上生明月', '天涯共此时', '明月几时有', '粒粒皆辛苦', '读书破万卷', '下笔如有神', '行行出状元',
  '日久见人心', '疾风知劲草', '路遥知马力', '礼轻情意重', '水火不相容', '名师出高徒', '一字值千金', '十里不同风', '百善孝为先', '家和万事兴',
];

export function wordsFor(lang: WordGuessLang, length: WordGuessLength): readonly string[] {
  if (lang === 'zh') return length === 4 ? WORDS_ZH_4 : WORDS_ZH_5;
  return length === 4 ? WORDS_EN_4 : WORDS_EN_5;
}
