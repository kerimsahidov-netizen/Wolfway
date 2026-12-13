// A scene offers two valid intentions. The chosen intent changes the
// follow-up, listening task and ending. Wrong replies can be retried.
export const stories = `
Утро в пекарне|Good morning! What can I get you?|Доброе утро! Что вам предложить?
A roll, please.|Булочку, пожалуйста.|With butter or jam?|С маслом или джемом?|Попроси джем отдельно.|Jam on the side, please.|Джем отдельно, пожалуйста.|No jam, thanks.|Just butter, please.|On the side означает, что добавку подадут отдельно.|Пекарь кладёт джем в маленькую баночку. Можно идти на пикник!
A cup of tea, please.|Чашку чая, пожалуйста.|For here or to go?|Здесь или с собой?|Возьми чай с собой.|To go, please.|С собой, пожалуйста.|For here, please.|A table for two.|To go говорят о заказе, который забирают с собой.|У тебя горячий чай в стаканчике. Луми уже ждёт у фонтана.
Две дороги на озеро|The lake is far. How do you want to get there?|До озера далеко. Как хочешь туда добраться?
Let's take the bus.|Поедем на автобусе.|The bus comes at a quarter to ten. Is that OK?|Автобус приходит без четверти десять. Подходит?|Подтверди время цифрами.|Yes, 9:45 is fine.|Да, 9:45 подходит.|Yes, 10:15 is fine.|Yes, 10:45 is fine.|A quarter to означает, что до следующего часа осталось 15 минут.|Вы приехали к озеру как раз к открытию лодочной станции.
I'd like to walk.|Я хочу пройти пешком.|Take the red trail. The blue one is closed.|Иди по красной тропе. Синяя закрыта.|Уточни, где начинается открытая тропа.|Where does the red trail start?|Где начинается красная тропа?|Where does the blue trail start?|Is the red trail closed?|The blue one заменяет the blue trail. Closed значит «закрыта».|Красная тропа вывела вас к тихой бухте. Там плавают утки.
На вокзале|Are you travelling alone or with a friend?|Вы путешествуете одни или с другом?
I'm travelling alone.|Я еду один.|A single or a return? The last train back is at six.|В одну сторону или туда и обратно? Последний обратный поезд в шесть.|Купи билет в обе стороны.|A return ticket, please.|Билет туда и обратно, пожалуйста.|A single ticket, please.|Two singles to York, please.|Return подразумевает и обратную поездку.|Оба билета у тебя. До обратного поезда можно осмотреть город.
With a friend.|С другом.|We have two seats together in the next carriage.|В соседнем вагоне есть два места рядом.|Попроси оба места рядом.|We'll take both seats, please.|Мы возьмём оба места, пожалуйста.|Just one seat, please.|We want separate seats.|Both означает «оба». Separate — «раздельные».|Вы вместе любуетесь морем из окна поезда.
В гостевом доме|Would you like a room upstairs or downstairs?|Хотите комнату наверху или внизу?
Upstairs, please.|Наверху, пожалуйста.|The lift is broken. The stairs are on your left.|Лифт сломан. Лестница слева.|Скажи, что пойдёшь по лестнице.|I'll take the stairs.|Я пойду по лестнице.|I'll take the lift.|I'll wait downstairs.|В этой ситуации take означает «воспользоваться».|Из комнаты наверху видно всю долину.
Downstairs, please.|Внизу, пожалуйста.|There is a quiet room by the garden and a big one by the road.|Есть тихая комната у сада и большая у дороги.|Выбери тихую комнату.|The one by the garden, please.|Ту, что у сада, пожалуйста.|The big one, please.|The one by the road.|By в описании места означает «рядом с».|За окном вашей комнаты поют птицы.
Звонок домой|Hi! Do you want a video call or a voice call?|Привет! Поговорим по видео или голосом?
Let's try video.|Давай попробуем видео.|I can see you, but I can't hear you.|Я тебя вижу, но не слышу.|Скажи, что включишь микрофон.|I'll turn on my microphone.|Я включу микрофон.|I'll turn off my microphone.|I'll turn on my camera.|Hear связано со звуком, see со зрением. Turn on значит «включить».|Теперь слышно каждое слово. Покажи родным вид из окна!
Just a voice call.|Только голосом.|The signal is weak. Can we talk in ten minutes?|Связь плохая. Можем поговорить через десять минут?|Пообещай перезвонить через десять минут.|I'll call back in ten minutes.|Я перезвоню через десять минут.|I called ten minutes ago.|Let's talk for ten minutes.|In означает «через», ago — «назад», for — длительность.|У моста связь отличная. Теперь вы можете спокойно поговорить.
Уличный рынок|Are you looking for fruit or vegetables?|Ищете фрукты или овощи?
Some fruit, please.|Немного фруктов, пожалуйста.|Apples are two pounds a kilo. Pears are three.|Яблоки по два фунта за кило. Груши по три.|Купи килограмм на два фунта.|A kilo of apples, please.|Килограмм яблок, пожалуйста.|A kilo of pears, please.|Two kilos of apples, please.|A kilo — один килограмм. Обрати внимание на цену каждого фрукта.|У вас целый пакет яблок для пирога.
Some vegetables, please.|Немного овощей, пожалуйста.|We only have carrots and potatoes today.|Сегодня у нас только морковь и картофель.|Возьми оба вида овощей.|A little of each, please.|Всего понемногу, пожалуйста.|Only carrots, please.|No potatoes, thanks.|Each здесь относится к каждому виду овощей.|На ужин можно сварить овощной суп.
Неожиданный дождь|It's raining. Museum or cinema?|Идёт дождь. Музей или кино?
Let's visit the museum.|Давай сходим в музей.|The ground floor is free. The first floor costs five pounds.|Вход на уровень улицы бесплатный. Этажом выше вход стоит пять фунтов.|Уточни, где бесплатный зал.|Where's the ground floor?|Где этаж на уровне улицы?|Where's the first floor?|Can I pay by card?|В Британии ground floor находится на уровне улицы, а first floor — над ним.|В бесплатном зале вы нашли старую карту лесных троп.
Let's see a film.|Посмотрим фильм.|The cartoon starts at four. The comedy starts an hour later.|Мультфильм начинается в четыре. Комедия на час позже.|Возьми два билета на комедию.|Two tickets for five, please.|Два билета на пять, пожалуйста.|Two tickets for four, please.|One ticket for five, please.|An hour later означает «часом позже». Прибавь час к четырём.|Вы успели на комедию и даже купили попкорн.
Вечер в лагере|Shall we cook or put up the tent first?|Сначала приготовим еду или поставим палатку?
Let's cook first.|Давай сначала приготовим еду.|We have bread and cheese, but no knife.|У нас есть хлеб и сыр, но нет ножа.|Попроси одолжить недостающую вещь.|Can I borrow your knife?|Можно взять твой нож на время?|Can I lend you my knife?|Can I borrow your bread?|Borrow означает «взять на время», lend — «дать на время».|Ужин готов. Луми зовёт всех к столу.
Let's put up the tent.|Давай поставим палатку.|The ground by the lake is wet. It's dry under the trees.|У озера земля мокрая. Под деревьями сухо.|Предложи сухое место.|Let's stay under the trees.|Давай останемся под деревьями.|Let's stay by the lake.|Let's find a wet spot.|Dry — «сухой», wet — «мокрый». Under указывает, что находится сверху.|Палатка стоит под деревьями. Из неё видно звёзды.
`
  .trim()
  .split(/\r?\n/)
  .reduce((stories, line, i) => {
    if (i % 3 === 0) {
      const [title, en, ru] = line.split('|');
      stories.push({ title, en, ru, paths: [] });
    } else {
      const [en, ru, question, translation, goal, answer, meaning, wrong, other, hint, ending] =
        line.split('|');
      stories
        .at(-1)
        .paths.push({ en, ru, question, translation, goal, answer, meaning, wrong, other, hint, ending });
    }
    return stories;
  }, []);

export const traps = `
Как сказать «Мне 20 лет»?|I am twenty.|I have twenty years.|Для возраста нужен be. Число можно оставить без years old.
Я согласен.|I agree.|I am agree.|Agree уже глагол. Отдельная форма be ему не нужна.
Я жду автобус.|I'm waiting for the bus.|I'm waiting the bus.|Перед тем, кого или что мы ждём, у wait появляется for.
Я слушаю музыку.|I'm listening to music.|I'm listening music.|Listen присоединяет объект через to.
У меня хорошие новости.|The news is good.|The news are good.|Несмотря на s на конце, news требует глагола в единственном числе.
Он хорошо говорит по-английски.|He speaks English well.|He speaks English good.|Нужна характеристика действия speaks. Для неё подойдёт наречие well.
Можно взять твою ручку?|Can I borrow your pen?|Can I lend your pen?|Borrow — берёшь у другого. Lend — даёшь другому.
На улице холодно.|It's cold outside.|There is cold outside.|Погоду обычно описывают через It is и прилагательное.
Она дома.|She's at home.|She's in home.|Для местонахождения дома запомни сочетание at home.
Я иду домой.|I'm going home.|I'm going to home.|Home уже обозначает направление, поэтому to не требуется.
Как это называется?|What is it called?|How is it called?|Для названия спрашивай What. How пригодится для способа действия.
Мне нравится эта книга.|I like this book.|To me likes this book.|В английском сначала называют того, кому нравится предмет, затем like.
Два совета|Two pieces of advice|Two advices|Advice не считают напрямую. Отдельные советы считают через pieces.
Что она делает каждый день?|What does she do every day?|What does she does every day?|Указание на she уже есть в does. Дальше нужен глагол do без окончания.
На фото трое детей.|There are three children in the photo.|There are three childrens in the photo.|Children уже множественное число. Добавлять ещё одно s не нужно.
Я был там вчера.|I was there yesterday.|I did be there yesterday.|У be свои формы прошлого времени. После I используй was.
Мне скучно.|I'm bored.|I'm boring.|Bored описывает твои ощущения. Boring означает, что ты сам наводишь скуку.
Встретимся в пятницу.|Let's meet on Friday.|Let's meet in Friday.|Перед днём недели ставь on. Для месяца подходит in.
`
  .trim()
  .split(/\r?\n/)
  .map((line) => {
    const [ru, en, wrong, why] = line.split('|');
    return { ru, en, wrong, why };
  });
