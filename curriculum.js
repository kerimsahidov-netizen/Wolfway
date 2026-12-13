import {additions,makeTopics,topicMaterial} from './course-content.js';
import {legacyMaterials} from './legacy-course-content.js';
import {foundationsAdditions} from './foundations-course-content.js';
import {advancedAdditions} from './advanced-course-content.js';

const lesson=(title,subtitle,words)=>({title,subtitle,words:words.map(([en,ru,pron])=>({en,ru,pron}))});
export const levels=[
{id:'A0',name:'С нуля',description:'Буквы, первые слова и простые фразы',place:'Лес первых открытий',lessons:[
lesson('Первые буквы','Познакомься с A, B и C',[['A','эй','/eɪ/'],['B','би','/biː/'],['C','си','/siː/']]),
lesson('Алфавит: D–I','Ещё шесть букв',[['D','ди'],['E','и'],['F','эф'],['G','джи'],['H','эйч'],['I','ай']]),
lesson('Алфавит: J–Q','Продолжаем знакомство',[['J','джей'],['K','кей'],['L','эл'],['M','эм'],['N','эн'],['O','оу'],['P','пи'],['Q','кью']]),
lesson('Алфавит: R–Z','Теперь ты знаешь все буквы',[['R','ар'],['S','эс'],['T','ти'],['U','ю'],['V','ви'],['W','дабл-ю'],['X','экс'],['Y','уай'],['Z','зед']]),
lesson('Привет, мир!','Начни свой первый разговор',[['Hello','Привет','/həˈləʊ/'],['Goodbye','До свидания','/ɡʊdˈbaɪ/'],['Thank you','Спасибо','/ˈθæŋk juː/']]),
lesson('Мои первые слова','Предметы вокруг нас',[['Cat','Кошка','/kæt/'],['Dog','Собака','/dɒɡ/'],['Book','Книга','/bʊk/']]),
lesson('Раз, два, три','Считаем до пяти',[['One','Один'],['Two','Два'],['Three','Три'],['Four','Четыре'],['Five','Пять']]),
lesson('Давай знакомиться','Твои первые предложения',[['My name is…','Меня зовут…'],['I am a student','Я ученик'],['Nice to meet you','Приятно познакомиться']])]},
{id:'A1',name:'Начальный',description:'Общение в повседневных ситуациях',place:'Долина знакомств',lessons:[lesson('О себе','Расскажи о себе',[['I live in Moscow','Я живу в Москве'],['I like music','Мне нравится музыка'],['I speak English','Я говорю по-английски']]),lesson('В кафе','Сделай первый заказ',[['A cup of tea, please','Чашку чая, пожалуйста'],['How much is it?','Сколько это стоит?'],['The bill, please','Счёт, пожалуйста']]),lesson('Каждый день','Простое настоящее время',[['I work every day','Я работаю каждый день'],['She reads books','Она читает книги'],['We play football','Мы играем в футбол']])]},
{id:'A2',name:'Базовый',description:'Путешествия, прошлое и планы',place:'Тропа путешественника',lessons:[lesson('Вчера и завтра','Говорим о времени',[['I went home','Я пошёл домой'],['We will meet tomorrow','Мы встретимся завтра'],['She was happy','Она была счастлива']]),lesson('В путешествии','Найди дорогу',[['Where is the station?','Где вокзал?'],['Turn left','Поверните налево'],['I need a ticket','Мне нужен билет']]),lesson('Сравниваем','Опиши различия',[['This is cheaper','Это дешевле'],['She is taller than me','Она выше меня'],['It is the biggest city','Это самый большой город']])]},
{id:'B1',name:'Средний',description:'Опыт, мнения и уверенные диалоги',place:'Холмы историй',lessons:[lesson('Жизненный опыт','Present Perfect в контексте',[['I have never been there','Я никогда там не был'],['Have you finished yet?','Ты уже закончил?'],['She has just arrived','Она только что приехала']]),lesson('Моё мнение','Обоснуй свою позицию',[['In my opinion','По моему мнению'],['I agree with you','Я с тобой согласен'],['It depends on the situation','Это зависит от ситуации']]),lesson('Если бы…','Представь возможности',[['If I had time, I would travel','Если бы у меня было время, я бы путешествовал'],['I wish I could swim','Жаль, что я не умею плавать'],['You should take a break','Тебе стоит сделать перерыв']])]},
{id:'B2',name:'Выше среднего',description:'Аргументы и оттенки смысла',place:'Перевал идей',lessons:[lesson('Сила аргумента','Свяжи свои мысли',[['Nevertheless','Тем не менее'],['Furthermore','Более того'],['On the other hand','С другой стороны']]),lesson('Рабочие встречи','Обсуждай решения',[['Let us weigh the options','Давайте взвесим варианты'],['We need to meet the deadline','Нам нужно уложиться в срок'],['Could you elaborate?','Не могли бы вы пояснить подробнее?']]),lesson('Фразовые глаголы','Понимай естественную речь',[['Put off','Откладывать'],['Come up with','Придумать'],['Look into','Изучить вопрос']])]},
{id:'C1',name:'Продвинутый',description:'Точность и естественность речи',place:'Вершина свободы',lessons:[lesson('Точный смысл','Подбирай выражения',[['A subtle distinction','Тонкое различие'],['A compelling argument','Убедительный аргумент'],['An underlying assumption','Лежащее в основе предположение']]),lesson('Идиомы','Читай между строк',[['A blessing in disguise','Нет худа без добра'],['The tip of the iceberg','Верхушка айсберга'],['To take it for granted','Принимать это как должное']]),lesson('Академическая речь','Формулируй выводы',[['The evidence suggests','Данные позволяют предположить'],['It remains to be seen','Это ещё предстоит выяснить'],['To a certain extent','В определённой степени']])]}];
export const getLevel=id=>levels.find(l=>l.id===id)||levels[0];

function lessonSteps({rule,words,practice}){
 const translations=[...new Set(words.map(word=>word.ru))];
 return [
  {type:'rule'},
  ...words.map(word=>({type:'word',word})),
  ...words.map(word=>({
   type:'translation',
   prompt:word.en,
   options:[word.ru,...translations.filter(translation=>translation!==word.ru).slice(0,2)],
   answer:word.ru,
  })),
  ...practice,
 ];
}

for(const level of levels){
 level.lessons.forEach((lesson,index)=>Object.assign(lesson,topicMaterial(legacyMaterials[level.id][index])));
 level.lessons.push(...makeTopics([
  ...additions[level.id]||[],
  ...foundationsAdditions[level.id]||[],
  ...advancedAdditions[level.id]||[],
 ]));
 for(const lesson of level.lessons) lesson.steps=lessonSteps(lesson);
}

import {buildRoute} from './a1.js';
const beginner = getLevel('A1');
Object.assign(beginner,buildRoute(beginner.lessons));
import {extend} from './routes.js';
extend(levels);
