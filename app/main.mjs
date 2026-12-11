import { Desk } from './desk.mjs';

const root = document.querySelector('#reader-app');
const desk = new Desk(root);
desk.open();

