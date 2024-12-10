'use client';

import * as React from 'react';
import CardSelector from '@/components/card-selector';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus } from 'lucide-react';
import { monteCarloSimulation } from '@/lib/montecarlo';
import {
  Card as PokerCard,
  Hand,
  CardRank,
  CardSuit,
  Cards,
  Odds,
} from '@/lib/poker-utils';

interface HandProps {
  handNumber: number;
  hand: Hand;
  onCardChange: (index: number, value: PokerCard) => void;
  winningOdds: number | null;
}

function HandCard({ handNumber, hand, onCardChange, winningOdds }: HandProps) {
  return (
    <Card className='w-full max-w-[200px]'>
      <CardHeader className='p-4'>
        <CardTitle className='text-sm'>
          Hand {handNumber}{' '}
          {winningOdds != null && `(${(winningOdds * 100).toFixed(2)}%)`}
        </CardTitle>
      </CardHeader>
      <CardContent className='p-4'>
        <div className='flex items-center justify-center space-x-2'>
          <CardSelector
            value={hand[0]}
            onChange={(value) => onCardChange(0, value)}
          />
          <CardSelector
            value={hand[1]}
            onChange={(value) => onCardChange(1, value)}
          />
        </div>
      </CardContent>
    </Card>
  );
}

const unknownCard = new PokerCard(CardRank.None, CardSuit.None);

export default function PokerEquityCalculator() {
  const [hands, setHands] = React.useState<Hand[]>([
    [unknownCard, unknownCard],
    [unknownCard, unknownCard],
  ]);
  const [board, setBoard] = React.useState<Cards>([
    unknownCard,
    unknownCard,
    unknownCard,
    unknownCard,
    unknownCard,
  ]);
  const [result, setResult] = React.useState<Odds | null>(null);

  const addHand = () => {
    setHands([...hands, [unknownCard, unknownCard]]);
  };

  const updateHand = (
    handIndex: number,
    cardIndex: number,
    card: PokerCard
  ) => {
    const newHands = [...hands];
    newHands[handIndex][cardIndex] = card;
    setHands(newHands);
  };

  const calculateEquity = async () => {
    const handOne = hands[0];
    const handTwo = hands[1];
    console.log(handOne, handTwo);
    const odds = await monteCarloSimulation(
      handOne,
      handTwo,
      board.filter((card) => !card.isUnknown())
    );
    console.log(odds);
    setResult(odds);
  };

  return (
    <div className='container mx-auto p-4'>
      <h1 className='text-3xl font-bold mb-6'>Poker Equity Calculator</h1>

      <div className='mb-6'>
        <h2 className='text-2xl font-semibold mb-4'>Player Hands</h2>
        <div className='flex flex-wrap gap-4 mb-4'>
          {hands.map((hand, index) => (
            <HandCard
              key={index}
              handNumber={index + 1}
              hand={hand}
              onCardChange={(cardIndex, value) =>
                updateHand(index, cardIndex, value)
              }
              winningOdds={result?.get(hands[index])?.win ?? null}
            />
          ))}
          <Button
            variant={'outline'}
            onClick={addHand}
            className='h-[168px] w-[200px]'>
            <Plus className='mr-2 h-6 w-6' /> Add Hand
          </Button>
        </div>
      </div>

      <Card className='mb-6'>
        <CardHeader>
          <CardTitle>
            Board{' '}
            {result != null &&
              `(${(
                result.results
                  .map((or) => or.tie)
                  .reduce((acc, tie) => acc + tie, 0) * 100
              ).toFixed(2)}%)`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className='flex items-center justify-center space-x-2'>
            {board.map((card, index) => (
              <CardSelector
                key={index}
                value={card}
                onChange={(value) =>
                  setBoard(board.map((c, i) => (i === index ? value : c)))
                }
              />
            ))}
          </div>
        </CardContent>
      </Card>

      <Button onClick={calculateEquity} className='mb-6'>
        Calculate Equity
      </Button>
    </div>
  );
}
