// Il quiz di fine capitolo. Ogni risposta ha il suo commento; "best" segna quella più solida.
window.QUIZ = {
  it: {
    title: 'Prima di voltare pagina',
    intro:
      'Tre situazioni nate da questo capitolo. Sono le stesse che capitano quando leggi un titolo, una slide o un report al lavoro.',
    questions: [
      {
        context: 'Matteo chiede se si può mentire dicendo soltanto la verità.',
        question:
          'In un quartiere gli incidenti sono passati da 2 a 4 in un anno. Quale frase è vera, ma rischia di ingannare di più?',
        options: [
          {
            text: '«Incidenti raddoppiati nel quartiere.»',
            best: true,
            note: 'È lei. Il 100% in più è esatto, ma con numeri così piccoli bastano due episodi casuali. Davanti a una percentuale, chiedi sempre: su quanti?',
          },
          {
            text: '«Due incidenti in più rispetto all’anno scorso.»',
            note: 'Questa mostra la scala: capisci subito che si parla di due episodi. Manca il contesto, però non gonfia nulla.',
          },
          {
            text: '«Da 2 a 4 incidenti: troppo pochi per parlare di tendenza.»',
            note: 'Questa è la più onesta: dà i numeri e dice quanto ci si può fidare. L’inganno sta altrove.',
          },
        ],
      },
      {
        context: 'Greta vuole conclusioni più incisive. Matteo non vuole togliere le avvertenze.',
        question: 'Devi scrivere tu quella slide. Che cosa fai?',
        options: [
          {
            text: 'Tolgo le avvertenze: chi decide vuole un messaggio netto.',
            note: 'La frase fila meglio, ma chi legge la userà anche dove non vale. Il problema che segnala Greta è reale, il rimedio costa troppo.',
          },
          {
            text: 'Lascio tutto com’è: la precisione viene prima.',
            note: 'Una cautela che nessuno capisce non protegge nessuno. Se il lettore si perde, userà solo il grafico.',
          },
          {
            text: 'Scrivo una frase breve e metto il limite subito accanto al numero.',
            best: true,
            note: 'Per esempio: «Si cammina di più (dati raccolti solo nei giorni feriali)». Chiaro e cauto insieme, senza note in fondo pagina.',
          },
        ],
      },
      {
        context: 'Mirko controlla il foglio: le formule sono corrette. Eppure Matteo dice che il grafico va tolto.',
        question: 'Da dove cominceresti a cercare il problema?',
        options: [
          {
            text: 'Ricontrollo ancora le formule, una per una.',
            note: 'Un controllo in più non fa male, ma un foglio può fare calcoli perfetti su dati sbagliati.',
          },
          {
            text: 'Da come sono stati raccolti i dati: chi manca, quando, con quali criteri.',
            best: true,
            note: 'Molti errori nascono prima della prima formula. Che cosa abbia visto Matteo, però, il capitolo non lo dice.',
          },
          {
            text: 'Rifaccio il grafico in modo più leggibile.',
            note: 'Un grafico più bello rende più convincente anche un errore.',
          },
        ],
      },
    ],
    outro: 'Tre domande da portarti dietro: su quanti? Che cosa manca? Come è stato raccolto?',
  },
  en: {
    title: 'Before you turn the page',
    intro:
      'Three situations taken from this chapter. They are the same ones you meet when you read a headline, a slide or a report at work.',
    questions: [
      {
        context: 'Matteo asks whether you can lie while saying nothing but the truth.',
        question:
          'Accidents in a neighbourhood went from 2 to 4 in a year. Which sentence is true, yet the most likely to mislead?',
        options: [
          {
            text: '“Accidents double in the neighbourhood.”',
            best: true,
            note: 'That’s the one. A 100% rise is accurate, but with numbers this small, two chance events are enough. Faced with a percentage, always ask: out of how many?',
          },
          {
            text: '“Two more accidents than last year.”',
            note: 'This one shows the scale: you see at once that we are talking about two events. It lacks context, but it inflates nothing.',
          },
          {
            text: '“From 2 to 4 accidents: too few to call it a trend.”',
            note: 'This is the most honest one: it gives the numbers and says how far to trust them. The trap is elsewhere.',
          },
        ],
      },
      {
        context: 'Greta wants more forceful conclusions. Matteo will not drop the caveats.',
        question: 'The slide is yours to write. What do you do?',
        options: [
          {
            text: 'Drop the caveats: decision makers want a clear message.',
            note: 'It reads better, but people will also use it where it does not hold. Greta has a real problem, and this cure costs too much.',
          },
          {
            text: 'Leave it all as it is: accuracy comes first.',
            note: 'A caveat nobody understands protects nobody. A lost reader will just take the chart.',
          },
          {
            text: 'Write a short sentence and put the limit right next to the number.',
            best: true,
            note: 'For example: “People walk more (data collected on weekdays only).” Clear and careful at once, with no footnotes.',
          },
        ],
      },
      {
        context: 'Mirko checks the sheet: the formulas are correct. Yet Matteo says the chart has to go.',
        question: 'Where would you start looking for the problem?',
        options: [
          {
            text: 'Check the formulas again, one by one.',
            note: 'Another check does no harm, but a sheet can do flawless sums on the wrong data.',
          },
          {
            text: 'With how the data were collected: who is missing, when, by what rules.',
            best: true,
            note: 'Many errors are born before the first formula. What Matteo actually saw, though, the chapter does not say.',
          },
          {
            text: 'Redraw the chart so it is easier to read.',
            note: 'A better-looking chart makes a mistake more convincing too.',
          },
        ],
      },
    ],
    outro: 'Three questions to take with you: out of how many? What is missing? How was it collected?',
  },
};
