type BookingTopicProps = {
  topic?: string;
  className?: string;
};

export function BookingTopic({ topic, className }: BookingTopicProps) {
  if (!topic) return null;

  return (
    <p className={className}>
      Тема встречи: <span className="font-semibold">{topic}</span>
    </p>
  );
}
