type Sport = {
  id: string
  name: string
  banglaName: string
  rule: string
}

const sports: Sport[] = [
  { id: 'badminton', name: 'Badminton', banglaName: 'ব্যাডমিন্টন', rule: 'One on one in the lane' },
  { id: 'cricket', name: 'Short pitch cricket', banglaName: 'শর্ট পিচ ক্রিকেট', rule: 'Hit a six and you are out' },
  { id: 'football', name: 'Short bar football', banglaName: 'শর্ট বার ফুটবল', rule: 'The keeper cannot use hands' },
]

function App() {
  return (
    <main>
      <h1>Golir Khela</h1>
      <p>Three street sports from Bangladesh.</p>

      {sports.map((sport) => (
        <section key={sport.id}>
          <h2>{sport.name} ({sport.banglaName})</h2>
          <p>{sport.rule}</p>
        </section>
      ))}
    </main>
  )
}

export default App