import Fuse from 'fuse.js';
import snowball from 'snowball-stemmers';
const stemmer=snowball.newStemmer('portuguese');
globalThis.SAPNLP={Fuse,stem:word=>stemmer.stem(String(word))};
