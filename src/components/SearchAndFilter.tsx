
import React from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search } from 'lucide-react';

interface SearchAndFilterProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  gradeFilter: string;
  onGradeFilterChange: (value: string) => void;
  sortBy: string;
  onSortByChange: (value: string) => void;
}

const SearchAndFilter = React.memo(({
  searchTerm,
  onSearchChange,
  gradeFilter,
  onGradeFilterChange,
  sortBy,
  onSortByChange
}: SearchAndFilterProps) => {
  const handleSortChange = (value: string) => {
    console.log('Sort change triggered:', value);
    onSortByChange(value);
  };

  const handleGradeChange = (value: string) => {
    console.log('Grade change triggered:', value);
    onGradeFilterChange(value);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    console.log('Search change triggered:', e.target.value);
    onSearchChange(e.target.value);
  };

  return (
    <div className="space-y-4 mb-8">
      <div className="relative group">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 via-purple-500/20 to-indigo-500/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
        <div className="relative">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-blue-500/70 h-5 w-5 transition-colors duration-300 group-focus-within:text-blue-600" />
          <Input
            type="text"
            placeholder="Search by name or ID..."
            value={searchTerm}
            onChange={handleSearchChange}
            className="pl-12 pr-6 py-4 h-14 bg-gradient-to-r from-white/95 via-white/90 to-blue-50/80 backdrop-blur-xl border-0 rounded-2xl shadow-xl text-gray-700 placeholder:text-blue-400/70 text-base font-medium ring-2 ring-blue-100/50 focus:ring-blue-300/50 transition-all duration-300"
            disabled={false}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="group relative">
          <div className="absolute inset-0 bg-gradient-to-r from-green-500/20 to-emerald-500/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          <Select 
            value={gradeFilter} 
            onValueChange={handleGradeChange}
            disabled={false}
          >
            <SelectTrigger className="relative h-14 bg-gradient-to-r from-white/95 via-white/90 to-green-50/80 backdrop-blur-xl border-0 rounded-2xl shadow-lg ring-2 ring-green-100/50 hover:ring-green-200/60 transition-all duration-300 text-base font-medium z-10">
              <SelectValue placeholder="Select Grade Level" />
            </SelectTrigger>
            <SelectContent className="bg-white backdrop-blur-xl border border-gray-200/50 rounded-2xl shadow-2xl z-50">
              <SelectItem value="all-grades" className="text-base font-medium hover:bg-green-50/50 rounded-xl">All Grades</SelectItem>
              <SelectItem value="Grade 1" className="text-base font-medium hover:bg-green-50/50 rounded-xl">Grade 1</SelectItem>
              <SelectItem value="Grade 2" className="text-base font-medium hover:bg-green-50/50 rounded-xl">Grade 2</SelectItem>
              <SelectItem value="Grade 3" className="text-base font-medium hover:bg-green-50/50 rounded-xl">Grade 3</SelectItem>
              <SelectItem value="Grade 4" className="text-base font-medium hover:bg-green-50/50 rounded-xl">Grade 4</SelectItem>
              <SelectItem value="Grade 5" className="text-base font-medium hover:bg-green-50/50 rounded-xl">Grade 5</SelectItem>
              <SelectItem value="Grade 6" className="text-base font-medium hover:bg-green-50/50 rounded-xl">Grade 6</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="group relative">
          <div className="absolute inset-0 bg-gradient-to-r from-purple-500/20 to-indigo-500/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          <Select 
            value={sortBy} 
            onValueChange={handleSortChange}
            disabled={false}
          >
            <SelectTrigger className="relative h-14 bg-gradient-to-r from-white/95 via-white/90 to-purple-50/80 backdrop-blur-xl border-0 rounded-2xl shadow-lg ring-2 ring-purple-100/50 hover:ring-purple-200/60 transition-all duration-300 text-base font-medium z-10">
              <SelectValue placeholder="Sort Options" />
            </SelectTrigger>
            <SelectContent className="bg-white backdrop-blur-xl border border-gray-200/50 rounded-2xl shadow-2xl z-50">
              <SelectItem value="default" className="text-base font-medium hover:bg-purple-50/50 rounded-xl">Default Order</SelectItem>
              <SelectItem value="accuracy-high" className="text-base font-medium hover:bg-purple-50/50 rounded-xl">Accuracy (High to Low)</SelectItem>
              <SelectItem value="speed-fast" className="text-base font-medium hover:bg-purple-50/50 rounded-xl">Speed (Fast to Slow)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
});

SearchAndFilter.displayName = 'SearchAndFilter';

export default SearchAndFilter;
