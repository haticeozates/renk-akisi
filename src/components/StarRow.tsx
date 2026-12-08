import { Star } from 'lucide-react';

interface StarRowProps {
  stars: number;
  size: number;
}

const StarRow = ({ stars, size }: StarRowProps) => (
  <>
    {Array.from({ length: 3 }, (_, index) => (
      <Star key={index} size={size} fill={index < stars ? 'currentColor' : 'none'} />
    ))}
  </>
);

export default StarRow;
