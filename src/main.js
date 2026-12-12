import './style.css';
import { start } from './kit.js';
import { createGame } from './game.js';

start({ slug: 'twist-block', sky: '#14161c' }, createGame);
