import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

interface Word {
  id: number
  ko: string
  uz: string
  level: number
}

interface WordTableProps {
  words: Word[]
  selectedWords: number[]
  onSelectionChange: (selected: number[]) => void
  userWords: number[]
}

export default function WordTable({ words, selectedWords, onSelectionChange, userWords }: WordTableProps) {
  const handleWordToggle = (wordId: number) => {
    if (selectedWords.includes(wordId)) {
      onSelectionChange(selectedWords.filter((id) => id !== wordId))
    } else {
      onSelectionChange([...selectedWords, wordId])
    }
  }

  const getLevelColor = (level: number) => {
    switch (level) {
      case 1:
        return "bg-green-100 text-green-800"
      case 2:
        return "bg-yellow-100 text-yellow-800"
      case 3:
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <div className="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          {/* TableRow ichidagi bo'sh joylar olib tashlandi */}
          <TableRow>
            <TableHead className="w-12">№</TableHead>
            <TableHead className="w-12">Tanlash</TableHead>
            <TableHead>Koreys tili</TableHead>
            <TableHead>O'zbek tili</TableHead>
            <TableHead>Daraja</TableHead>
            <TableHead>Holat</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {words.map((word, index) => (
            // TableRow ichidagi bo'sh joylar olib tashlandi
            <TableRow key={word.id}>
              <TableCell className="font-medium">{word.id}</TableCell>
              <TableCell>
                <Checkbox
                  checked={selectedWords.includes(word.id)}
                  onCheckedChange={() => handleWordToggle(word.id)}
                  disabled={userWords.includes(word.id)}
                />
              </TableCell>
              <TableCell className="font-medium">{word.ko}</TableCell>
              <TableCell>{word.uz}</TableCell>
              <TableCell>
                <Badge className={getLevelColor(word.level)}>Daraja {word.level}</Badge>
              </TableCell>
              <TableCell>
                {userWords.includes(word.id) ? (
                  <Badge variant="secondary">Qo'shilgan</Badge>
                ) : (
                  <Badge variant="outline">Yangi</Badge>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
